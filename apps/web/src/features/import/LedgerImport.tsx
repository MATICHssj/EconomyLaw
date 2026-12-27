import { useMemo, useState } from 'react';
import { dedupe, type LedgerTable } from '@fina/bank-profiles';
import {
  assignToPot,
  formatShortDate,
  LIABILITY_TYPES,
  newId,
  normalizeText,
  txEffects,
  type Account,
  type CardPot,
  type Transaction,
} from '@fina/core';
import { guessCategory } from '@fina/parser';
import { Badge, Button, Card, CardTitle, Money, Select, Tip, Toggle } from '@/components/ui';
import { clean, commitWithUndo, newAccount, type Change } from '@/lib/actions';
import { newMember } from '@/lib/cardpots';
import { usePartner } from '@/features/household/usePartner';
import { useData } from '@/stores/data';

interface Choice {
  /** 'no' = no traer · 'new:debit' / 'new:credit' = cuenta nueva · id de tu cuenta · 'pot' = lo que se va pagando */
  to: string;
  potId: string;
  keep: boolean;
}

/** Quién abonó, si el Excel lo dice; si no, la primera persona de esa parte. */
const payer = (pot: CardPot, who?: string) =>
  (pot.members.find((m) => who && normalizeText(m.name) === normalizeText(who)) ?? pot.members[0]!)
    .id;

/** Tu propio Excel: eliges qué tablas traer y a qué cuenta va cada una. */
export function LedgerImport({
  fileName,
  tables,
  onDone,
  onCancel,
  onBank,
}: {
  fileName: string;
  tables: LedgerTable[];
  onDone: () => void;
  onCancel: () => void;
  onBank: () => void;
}) {
  const accounts = useData((s) => s.data.accounts);
  const txs = useData((s) => s.data.transactions);
  const pots = useData((s) => s.data.cardPots);
  const myName = useData((s) => s.profile?.name) || 'Yo';
  const { partner } = usePartner();
  const [choices, setChoices] = useState<Record<string, Choice>>({});
  const [busy, setBusy] = useState(false);
  const get = (id: string): Choice => choices[id] ?? { to: 'no', potId: '', keep: true };
  const set = (id: string, patch: Partial<Choice>) =>
    setChoices((c) => ({ ...c, [id]: { ...get(id), ...patch } }));
  const chosen = tables.filter((t) => get(t.id).to !== 'no');
  const bySheet = useMemo(() => {
    const m = new Map<string, LedgerTable[]>();
    for (const t of tables) m.set(t.sheet, [...(m.get(t.sheet) ?? []), t]);
    return [...m];
  }, [tables]);

  function build(): { changes: Change[]; count: number; repeated: number; pots: number } {
    const changes: Change[] = [];
    const stamp = new Date().toISOString();
    const seen = new Map<string, Transaction[]>();
    const openings = new Map<string, number>();
    let count = 0;
    let repeated = 0;
    let newPots = 0;
    for (const table of chosen) {
      const c = get(table.id);
      if (c.to === 'pot') {
        const names = table.people.length ? table.people : [myName];
        const pot: CardPot = {
          id: newId(),
          name: table.title,
          kind: 'project',
          accountId: null,
          openingCents: table.remainingCents ?? 0,
          members: names.map((n) => {
            const isMe = normalizeText(n) === normalizeText(myName);
            const isPartner = !!partner && normalizeText(n) === normalizeText(partner.name);
            return newMember(n, { isMe, ...(isPartner ? { uid: partner.uid } : {}) });
          }),
          note: `De tu Excel: ${table.rows.length} abonos anteriores.`,
          archived: !table.remainingCents,
          createdAt: stamp,
        };
        changes.push({ space: 'personal', col: 'cardPots', before: null, after: pot });
        newPots++;
        continue;
      }
      let account: Account | undefined = accounts.find((a) => a.id === c.to);
      const isNew = !account;
      if (!account) {
        account = newAccount({
          name: table.title.slice(0, 60),
          type: c.to === 'new:credit' ? 'credit' : 'debit',
          color: '#64748b',
        });
        changes.push({ space: 'personal', col: 'accounts', before: null, after: account });
      }
      const card = LIABILITY_TYPES.has(account.type);
      const existing = [
        ...txs.filter((t) => t.accountId === account.id || t.toAccountId === account.id),
        ...(seen.get(account.id) ?? []),
      ];
      const fresh = dedupe(table.rows, existing).map((r, i) => ({ ...r, who: table.rows[i]!.who }));
      const pot = card ? pots.find((p) => p.id === c.potId) : undefined;
      const added: Transaction[] = [];
      for (const r of fresh) {
        if (r.status !== 'new') {
          repeated++;
          continue;
        }
        const out = r.direction === 'out';
        const tx: Transaction = {
          id: newId(),
          // Un ingreso en la tarjeta es un abono, no dinero que ganaste.
          kind: out ? 'expense' : card ? 'debt_payment' : 'income',
          amountCents: r.amountCents,
          currency: 'MXN',
          amountMxnCents: r.amountCents,
          accountId: !out && card ? null : account.id,
          toAccountId: !out && card ? account.id : null,
          categoryId: out
            ? (guessCategory(r.description, 'expense')?.categoryId ?? 'other')
            : card
              ? null
              : (guessCategory(r.description, 'income')?.categoryId ?? 'other_income'),
          tags: r.who ? [normalizeText(r.who).replace(/[^a-z0-9]+/g, '-')].filter(Boolean) : [],
          description: r.description,
          date: r.date,
          createdAt: stamp,
          updatedAt: stamp,
          source: 'import',
          status: 'cleared',
          reconciled: false,
          attachments: [],
          dedupeHash: r.hash,
        };
        added.push(
          !pot
            ? tx
            : out
              ? assignToPot(tx, pot)
              : { ...tx, cardPotId: pot.id, cardPotMemberId: payer(pot, r.who) },
        );
      }
      seen.set(account.id, [...(seen.get(account.id) ?? []), ...added]);
      count += added.length;
      for (const tx of added)
        changes.push({ space: 'personal', col: 'transactions', before: null, after: tx });
      if (!isNew && c.keep)
        openings.set(
          account.id,
          (openings.get(account.id) ?? 0) +
            added.flatMap(txEffects).reduce((s, [id, v]) => s + (id === account.id ? v : 0), 0),
        );
    }
    // El saldo de hoy ya incluía todo esto: se mueve el saldo inicial, no el actual.
    for (const [id, delta] of openings) {
      const a = accounts.find((x) => x.id === id);
      if (a && delta)
        changes.push({
          space: a.space,
          col: 'accounts',
          before: clean(a),
          after: { ...clean(a), openingBalanceCents: a.openingBalanceCents - delta },
        });
    }
    return { changes, count, repeated, pots: newPots };
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardTitle>{fileName}</CardTitle>
        <p className="text-sm text-muted">
          Encontré {tables.length} {tables.length === 1 ? 'tabla' : 'tablas'}. Elige solo las que
          quieras traer y a dónde va cada una. Tu archivo no sale de este teléfono.
        </p>
        <div className="mt-2 flex flex-wrap gap-2">
          <Button size="sm" variant="ghost" onClick={onCancel}>
            Cambiar archivo
          </Button>
          <Button size="sm" variant="ghost" onClick={onBank}>
            Es de mi banco
          </Button>
        </div>
      </Card>
      {bySheet.map(([sheet, list]) => (
        <section key={sheet} className="space-y-2" aria-label={`Hoja ${sheet}`}>
          <h2 className="px-1 font-semibold text-ink">Hoja “{sheet}”</h2>
          {list.map((t) => {
            const c = get(t.id);
            const target = accounts.find((a) => a.id === c.to);
            const first = t.rows[0]!;
            const lastRow = t.rows[t.rows.length - 1]!;
            return (
              <Card key={t.id} className="space-y-3">
                <div>
                  <p className="font-semibold text-ink">{t.title}</p>
                  <p className="text-xs text-muted">
                    {t.rows.length} renglones · {formatShortDate(first.date)} a{' '}
                    {formatShortDate(lastRow.date)}
                    {t.people.length > 0 && ` · ${t.people.join(', ')}`}
                  </p>
                  <p className="mt-1 text-sm text-ink">
                    {t.kind === 'payments' ? (
                      <>
                        Abonado <Money cents={t.outCents + t.inCents} className="font-semibold" />
                        {t.remainingCents !== undefined && (
                          <>
                            {' '}
                            · falta <Money cents={t.remainingCents} className="font-semibold" />
                          </>
                        )}
                      </>
                    ) : (
                      <>
                        Entró <Money cents={t.inCents} className="font-semibold" /> · salió{' '}
                        <Money cents={t.outCents} className="font-semibold" />
                      </>
                    )}
                  </p>
                  <p className="truncate text-xs text-muted">
                    Ej.{' '}
                    {t.rows
                      .slice(0, 3)
                      .map((r) => r.description)
                      .join(', ')}
                  </p>
                  {t.skipped > 0 && (
                    <Badge tone="warn">{t.skipped} renglones sin fecha o monto claro</Badge>
                  )}
                </div>
                <Select
                  label="¿A dónde va?"
                  value={c.to}
                  onChange={(e) => set(t.id, { to: e.target.value })}
                  options={[
                    { value: 'no', label: 'No traer' },
                    ...(t.kind === 'payments'
                      ? [{ value: 'pot', label: 'Algo que se va pagando (solo lo que falta)' }]
                      : []),
                    ...accounts
                      .filter((a) => !a.archived)
                      .map((a) => ({ value: a.id, label: a.name })),
                    { value: 'new:debit', label: 'Cuenta nueva (dinero)' },
                    { value: 'new:credit', label: 'Tarjeta de crédito nueva' },
                  ]}
                />
                {target && LIABILITY_TYPES.has(target.type) && pots.length > 0 && (
                  <Select
                    label="¿Quién lo debe?"
                    value={c.potId}
                    onChange={(e) => set(t.id, { potId: e.target.value })}
                    options={[
                      { value: '', label: 'Yo (sin repartir)' },
                      ...pots
                        .filter((p) => !p.archived)
                        .map((p) => ({ value: p.id, label: p.name })),
                    ]}
                  />
                )}
                {target && (
                  <Toggle
                    label="No cambies el saldo de hoy"
                    description="Déjalo así si el saldo de esta cuenta ya está bien y solo quieres el historial."
                    checked={c.keep}
                    onChange={(keep) => set(t.id, { keep })}
                  />
                )}
              </Card>
            );
          })}
        </section>
      ))}
      <Tip>
        Si una hoja tiene contraseñas de tus bancos, no la guardes en Excel: usa un gestor de
        contraseñas. Fina solo lee tablas con fecha y monto.
      </Tip>
      {chosen.length > 0 && (
        <div className="sticky bottom-20 z-10">
          <Button
            block
            size="lg"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                const r = build();
                const bits = [
                  r.count ? `${r.count} movimientos` : '',
                  r.pots ? `${r.pots} ${r.pots === 1 ? 'cosa' : 'cosas'} por pagar` : '',
                ].filter(Boolean);
                await commitWithUndo(
                  r.changes,
                  `${bits.length ? `Listo: ${bits.join(' y ')}` : 'No había nada nuevo'}${r.repeated ? ` (${r.repeated} ya estaban)` : ''}`,
                );
                onDone();
              } finally {
                setBusy(false);
              }
            }}
          >
            {busy
              ? 'Guardando…'
              : `Traer ${chosen.length} ${chosen.length === 1 ? 'tabla' : 'tablas'}`}
          </Button>
        </div>
      )}
    </div>
  );
}

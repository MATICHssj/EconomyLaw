import { useRef, useState } from 'react';
import { FileSpreadsheet } from 'lucide-react';
import { findPots, type FoundPot } from '@fina/core';
import { Button, Card, Money, Select, Sheet } from '@/components/ui';
import { importPots, type PotPayer } from '@/lib/cardpots';
import { readSheets } from '@/lib/spreadsheet';
import { useData } from '@/stores/data';
import { toast } from '@/stores/ui';

type Choice = { on: boolean; payer: PotPayer };

/** Trae de un Excel las cuentas que se van pagando poco a poco, con sus abonos. */
export function ImportPots() {
  const file = useRef<HTMLInputElement>(null);
  const [reading, setReading] = useState(false);
  const [found, setFound] = useState<FoundPot[] | null>(null);

  async function read(f: File | undefined) {
    if (!f) return;
    setReading(true);
    try {
      const pots = findPots(await readSheets(f));
      if (pots.length) setFound(pots);
      else
        toast(
          'No encontré cuentas a pagos. Busco una lista “Compra, Monto” con sus abonos debajo.',
          'error',
        );
    } catch {
      toast('No pude leer ese archivo. Guárdalo como .xlsx y prueba otra vez.', 'error');
    } finally {
      setReading(false);
      if (file.current) file.current.value = '';
    }
  }

  return (
    <Card className="space-y-2">
      <p className="font-semibold text-ink">¿Ya llevas estas cuentas en Excel?</p>
      <p className="text-sm text-muted">
        Trae cada compra a pagos con sus abonos. El archivo se lee en tu teléfono; no se manda a
        ningún lado.
      </p>
      <input
        ref={file}
        type="file"
        accept=".xlsx"
        className="sr-only"
        aria-label="Excel con cuentas a pagos"
        tabIndex={-1}
        onChange={(e) => void read(e.target.files?.[0])}
      />
      <Button variant="soft" disabled={reading} onClick={() => file.current?.click()}>
        <FileSpreadsheet className="h-4 w-4" aria-hidden />{' '}
        {reading ? 'Leyendo…' : 'Traer de mi Excel'}
      </Button>
      {found && <PreviewSheet found={found} onClose={() => setFound(null)} />}
    </Card>
  );
}

function PreviewSheet({ found, onClose }: { found: FoundPot[]; onClose: () => void }) {
  const cards = useData((s) => s.data.accounts).filter((a) => a.type === 'credit' && !a.archived);
  const myName = useData((s) => s.profile?.name) || 'Yo';
  const people = [...new Set(found.flatMap((p) => p.people))];
  const [me, setMe] = useState(
    () => people.find((n) => n.toLowerCase() === myName.toLowerCase()) ?? '',
  );
  const [cardId, setCardId] = useState(cards.length === 1 ? cards[0]!.id : '');
  const [saving, setSaving] = useState(false);
  const [choices, setChoices] = useState<Record<string, Choice>>(() =>
    Object.fromEntries(
      found.map((p) => [
        p.id,
        {
          on: p.totalCents > p.paidCents,
          payer: p.payments.some((x) => x.who) && p.people.length > 1 ? 'group' : 'me',
        },
      ]),
    ),
  );
  const set = (id: string, patch: Partial<Choice>) =>
    setChoices((c) => ({ ...c, [id]: { ...c[id]!, ...patch } }));
  const picked = found.filter((p) => choices[p.id]!.on);
  return (
    <Sheet
      open
      onClose={onClose}
      title={`Encontré ${found.length} ${found.length === 1 ? 'cuenta' : 'cuentas'}`}
      focusFirstField={false}
      footer={
        <Button
          block
          disabled={!picked.length || saving}
          onClick={async () => {
            setSaving(true);
            await importPots(
              picked.map((p) => ({ found: p, payer: choices[p.id]!.payer })),
              { cardId: cardId || null, me, myName },
            );
            onClose();
          }}
        >
          Traer {picked.length} {picked.length === 1 ? 'cuenta' : 'cuentas'}
        </Button>
      }
    >
      <div className="space-y-4">
        {people.length > 0 && (
          <Select
            label="En tu Excel, ¿cuál eres tú?"
            value={me}
            onChange={(e) => setMe(e.target.value)}
            options={[
              { value: '', label: 'Ninguno' },
              ...people.map((n) => ({ value: n, label: n })),
            ]}
          />
        )}
        {cards.length > 1 && (
          <Select
            label="¿En qué tarjeta están?"
            value={cardId}
            onChange={(e) => setCardId(e.target.value)}
            options={[
              { value: '', label: 'En varias o no sé' },
              ...cards.map((c) => ({ value: c.id, label: c.name })),
            ]}
          />
        )}
        <ul className="divide-y divide-line">
          {found.map((p) => {
            const c = choices[p.id]!;
            const left = p.totalCents - p.paidCents;
            return (
              <li key={p.id} className="space-y-2 py-3">
                <label className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    className="h-5 w-5 shrink-0 accent-[var(--a-600)]"
                    checked={c.on}
                    onChange={(e) => set(p.id, { on: e.target.checked })}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium text-ink">{p.name}</span>
                    <span className="block text-xs text-muted">
                      {p.payments.length} {p.payments.length === 1 ? 'abono' : 'abonos'} ·{' '}
                      <Money cents={p.paidCents} /> de <Money cents={p.totalCents} />
                    </span>
                  </span>
                  <span className="text-right">
                    <Money cents={Math.abs(left)} className="block font-bold text-ink" />
                    <span className="block text-xs text-muted">
                      {left > 0 ? 'falta' : left < 0 ? 'de más' : 'pagado'}
                    </span>
                  </span>
                </label>
                {c.on && (
                  <Select
                    aria-label={`¿Quién paga ${p.name}?`}
                    value={c.payer}
                    onChange={(e) => set(p.id, { payer: e.target.value as PotPayer })}
                    options={[
                      { value: 'me', label: 'Lo pago yo' },
                      { value: 'other', label: `Lo paga otra persona (${p.name})` },
                      ...(p.people.length > 1
                        ? [{ value: 'group', label: `Entre ${p.people.join(', ')}` }]
                        : []),
                    ]}
                  />
                )}
              </li>
            );
          })}
        </ul>
        <p className="text-xs text-muted">
          Entre varios se divide en partes iguales; después puedes cambiarlo en Editar. Los abonos
          viejos no mueven tus cuentas: el saldo de tu tarjeta ya los trae descontados.
        </p>
      </div>
    </Sheet>
  );
}

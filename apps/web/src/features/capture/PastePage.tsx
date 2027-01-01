import { useMemo, useState } from 'react';
import { ClipboardList } from 'lucide-react';
import { normalizeText, type Transaction } from '@fina/core';
import type { ParsedEntry } from '@fina/parser';
import { commitEntries, parseContext } from '@/lib/actions';
import { useData } from '@/stores/data';
import { toast } from '@/stores/ui';
import {
  Badge,
  Button,
  Card,
  LinkButton,
  Money,
  PageHeader,
  Select,
  Tip,
  cx,
} from '@/components/ui';
import { readPasted, withKind } from './pasted';

interface Row {
  id: number;
  entry: ParsedEntry;
  include: boolean;
  /** Ya hay uno igual anotado. */
  repeated: boolean;
}

const plain = (k: string): k is 'expense' | 'income' => k === 'expense' || k === 'income';

const isSame = (e: ParsedEntry, t: Transaction) =>
  t.date === e.date &&
  t.amountMxnCents === e.amountMxnCents &&
  t.kind === e.kind &&
  normalizeText(t.description) === normalizeText(e.description);

/** Pega renglones de Excel, notas o un chat: se revisan juntos y se guardan de una vez. */
export default function PastePage() {
  const accounts = useData((s) => s.data.accounts);
  const categories = useData((s) => s.data.categories);
  const [text, setText] = useState('');
  const [rows, setRows] = useState<Row[] | null>(null);
  const [skipped, setSkipped] = useState<string[]>([]);
  const [accountId, setAccountId] = useState('');
  const [busy, setBusy] = useState(false);
  const active = accounts.filter((a) => !a.archived);

  function read() {
    const found = readPasted(text, parseContext());
    const txs = useData.getState().data.transactions;
    setSkipped(found.filter((r) => !r.entry).map((r) => r.raw));
    setRows(
      found.flatMap((r, id) => {
        if (!r.entry) return [];
        const entry = r.entry;
        const repeated = txs.some((t) => isSame(entry, t));
        return [{ id, entry, repeated, include: !repeated }];
      }),
    );
  }
  const patch = (id: number, p: Partial<Row>) =>
    setRows((all) => all?.map((r) => (r.id === id ? { ...r, ...p } : r)) ?? null);

  const chosen = useMemo(() => rows?.filter((r) => r.include) ?? [], [rows]);
  const total = (kind: 'expense' | 'income') =>
    chosen.filter((r) => r.entry.kind === kind).reduce((s, r) => s + r.entry.amountMxnCents, 0);

  async function save() {
    setBusy(true);
    try {
      // La cuenta elegida es para los que no dicen de cuál salió.
      await commitEntries(
        chosen.map(({ entry }) =>
          accountId && !entry.accountId && !entry.accountHint ? { ...entry, accountId } : entry,
        ),
      );
      setRows(null);
      setText('');
    } catch {
      toast('No se pudieron guardar. Intenta de nuevo.', 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="Pegar varios"
        subtitle="Copia renglones de Excel, de tus notas o de un chat y se anotan juntos."
        back
      />
      {!rows ? (
        <>
          <Card className="space-y-3">
            <label htmlFor="pegar" className="text-sm font-medium text-ink">
              Pega aquí, un movimiento por renglón
            </label>
            <textarea
              id="pegar"
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={9}
              placeholder={'tacos 120 ayer\ngasolina 600 con bbva\n+14500 quincena el 15'}
              className="w-full rounded-xl border border-line bg-surface p-3 text-ink outline-none focus:border-accent-500"
            />
            <Button block disabled={!text.trim()} onClick={read}>
              <ClipboardList className="h-5 w-5" /> Revisar
            </Button>
          </Card>
          <Tip>
            Desde Excel copia las columnas tal cual (fecha, concepto, monto). Si copias también los
            títulos, distingo cargos y abonos. Caben 300 renglones a la vez.
          </Tip>
          <p className="text-center text-sm text-muted">
            ¿Tienes el archivo completo?{' '}
            <LinkButton to="/importar" variant="ghost" size="sm">
              Impórtalo
            </LinkButton>
          </p>
        </>
      ) : (
        <>
          <Card className="space-y-3">
            <p className="text-ink">
              <b>
                {chosen.length} de {rows.length}
              </b>{' '}
              para guardar · utilizado <Money cents={total('expense')} className="font-semibold" />{' '}
              · te entró <Money cents={total('income')} className="font-semibold" />
            </p>
            {active.length > 0 && (
              <Select
                label="¿De qué cuenta son los que no lo dicen?"
                value={accountId}
                onChange={(e) => setAccountId(e.target.value)}
                options={[
                  { value: '', label: 'La de siempre' },
                  ...active.map((a) => ({ value: a.id, label: a.name })),
                ]}
              />
            )}
          </Card>
          {skipped.length > 0 && (
            <Card className="border-amber-200 bg-amber-50 dark:border-amber-900 dark:bg-amber-950/40">
              <p className="font-semibold text-ink">
                {skipped.length === 1
                  ? 'Un renglón sin monto'
                  : `${skipped.length} renglones sin monto`}
              </p>
              <ul className="mt-1 text-sm text-muted">
                {skipped.slice(0, 5).map((s, i) => (
                  <li key={i} className="truncate">
                    {s}
                  </li>
                ))}
              </ul>
            </Card>
          )}
          <Card className="p-2">
            <ul className="divide-y divide-line">
              {rows.map((r) => {
                const e = r.entry;
                return (
                  <li
                    key={r.id}
                    className={cx(
                      'flex flex-wrap items-center gap-2 px-1 py-2 sm:flex-nowrap',
                      !r.include && 'opacity-60',
                    )}
                  >
                    <input
                      type="checkbox"
                      aria-label={`Guardar ${e.description}`}
                      checked={r.include}
                      onChange={() => patch(r.id, { include: !r.include })}
                      className="h-5 w-5 shrink-0"
                    />
                    <input
                      aria-label={`Descripción de ${e.description}`}
                      value={e.description}
                      maxLength={120}
                      onChange={(ev) =>
                        patch(r.id, { entry: { ...e, description: ev.target.value } })
                      }
                      className="min-w-0 flex-1 basis-32 rounded-lg border border-transparent bg-transparent px-2 py-1.5 font-medium text-ink hover:border-line"
                    />
                    <Money
                      cents={e.amountCents}
                      currency={e.currency}
                      kind={plain(e.kind) ? e.kind : 'neutral'}
                      className="shrink-0 font-semibold sm:order-last"
                    />
                    <div className="flex w-full flex-wrap items-center gap-2 pl-7 text-sm sm:w-auto sm:flex-nowrap sm:pl-0">
                      {r.repeated && <Badge tone="warn">Ya está</Badge>}
                      <input
                        type="date"
                        aria-label={`Fecha de ${e.description}`}
                        value={e.date}
                        onChange={(ev) =>
                          ev.target.value && patch(r.id, { entry: { ...e, date: ev.target.value } })
                        }
                        className="rounded-lg border border-line bg-surface px-1.5 py-1 text-ink"
                      />
                      {plain(e.kind) && (
                        <>
                          <select
                            aria-label={`Tipo de ${e.description}`}
                            value={e.kind}
                            onChange={(ev) =>
                              patch(r.id, {
                                entry: withKind(e, ev.target.value as 'expense' | 'income'),
                              })
                            }
                            className="rounded-lg border border-line bg-surface px-1.5 py-1 text-ink"
                          >
                            <option value="expense">Gasto</option>
                            <option value="income">Ingreso</option>
                          </select>
                          <select
                            aria-label={`Categoría de ${e.description}`}
                            value={e.categoryId ?? 'review'}
                            onChange={(ev) =>
                              patch(r.id, { entry: { ...e, categoryId: ev.target.value } })
                            }
                            className="min-w-0 flex-1 basis-full truncate rounded-lg border border-line bg-surface px-1.5 py-1 text-ink sm:w-40 sm:flex-none sm:basis-auto"
                          >
                            {!categories.some((c) => c.id === (e.categoryId ?? 'review')) && (
                              <option value={e.categoryId ?? 'review'}>Por revisar</option>
                            )}
                            {categories
                              .filter(
                                (c) => c.id === e.categoryId || (!c.archived && c.type === e.kind),
                              )
                              .map((c) => (
                                <option key={c.id} value={c.id}>
                                  {c.name}
                                </option>
                              ))}
                          </select>
                        </>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
            {rows.length === 0 && (
              <p className="p-3 text-center text-muted">No encontré montos en lo que pegaste.</p>
            )}
          </Card>
          <div className="flex gap-2">
            <Button variant="secondary" onClick={() => setRows(null)}>
              Regresar
            </Button>
            <Button block disabled={busy || !chosen.length} onClick={() => void save()}>
              Guardar {chosen.length}
            </Button>
          </div>
        </>
      )}
    </div>
  );
}

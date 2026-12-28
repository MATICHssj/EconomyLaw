import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { Pencil, PiggyBank } from 'lucide-react';
import {
  INCOME_KIND_INFO,
  addDays,
  describePayday,
  formatLongDate,
  lateIncome,
  nextIncome,
  formatMonthKey,
  incomeSummary,
  newId,
  percent,
  profilePersonas,
  sourcesForPersonas,
  todayISO,
  type IncomeSource,
  type Transaction,
} from '@fina/core';
import { EmojiIcon } from '@/components/icons';
import { commitWithUndo, currentSpace, defaultAccountId, saveIncomeSources } from '@/lib/actions';
import { useData, useDocs } from '@/stores/data';
import { toast } from '@/stores/ui';
import {
  Button,
  Card,
  CardTitle,
  EmptyState,
  Input,
  Money,
  PageHeader,
  ProgressBar,
  Sheet,
  Stat,
  Tip,
  cx,
} from '@/components/ui';
import { IncomeSourcesEditor } from './IncomeSourcesEditor';

/** Tus ingresos: todos los que tengas, fijos o variables, y cuánto te cayó de cada uno. */
export default function IncomePage() {
  const profile = useData((s) => s.profile);
  const txs = useDocs('transactions');
  const accounts = useDocs('accounts');
  const today = todayISO();
  const sources = useMemo(() => profile?.incomeSources ?? [], [profile]);
  const [editing, setEditing] = useState<IncomeSource[] | null>(null);
  const sum = useMemo(() => incomeSummary(sources, txs, today), [sources, txs, today]);
  const savings = accounts.find((a) => !a.archived && a.type === 'savings');

  function startEditing() {
    if (sources.length) return setEditing(sources);
    const suggested = sourcesForPersonas(profilePersonas(profile));
    setEditing(suggested.length ? suggested : sourcesForPersonas(['employee']));
  }

  async function setAside(amount: number) {
    if (!savings) return;
    const stamp = new Date().toISOString();
    const tx: Transaction = {
      id: newId(),
      kind: 'transfer',
      amountCents: amount,
      currency: 'MXN',
      amountMxnCents: amount,
      accountId: defaultAccountId(),
      toAccountId: savings.id,
      categoryId: null,
      tags: [],
      description: 'Apartado de ingresos variables',
      date: today,
      createdAt: stamp,
      updatedAt: stamp,
      source: 'app',
      status: 'cleared',
      reconciled: false,
      attachments: [],
    };
    await commitWithUndo(
      [{ space: currentSpace(), col: 'transactions', before: null, after: tx }],
      `Apartaste lo extra en ${savings.name}`,
    );
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="Tus ingresos"
        subtitle="Sueldos, negocios, comisiones, lo que te dan… todo lo que te cae."
        back
        actions={
          <Button size="sm" variant="secondary" onClick={startEditing}>
            <Pencil className="h-4 w-4" /> {sources.length ? 'Editar' : 'Agregar'}
          </Button>
        }
      />

      {!sources.length ? (
        <EmptyState
          emoji="i:salary"
          title="¿De dónde te llega dinero?"
          text="Agrega todos tus ingresos: dos sueldos, sueldo y negocio, beca y trabajo, comisiones… Te digo cuál cae primero, cuánto te entra en un mes normal y en uno flojo, y cuánto gana cada negocio."
          action={<Button onClick={startEditing}>Agregar mis ingresos</Button>}
        />
      ) : (
        <>
          <div className="grid grid-cols-3 gap-2">
            <Stat label="Este mes te cayó" value={<Money cents={sum.receivedThisMonthCents} />} />
            <Stat label="Mes normal" value={<Money cents={sum.expectedCents} />} />
            <Stat label="Mes flojo" value={<Money cents={sum.baseCents} />} />
          </div>

          {sum.hasVariable && (
            <Card className="space-y-2">
              <CardTitle>Si lo que te cae cambia</CardTitle>
              <p className="text-sm text-muted">
                Planea tus gastos con lo de un <b className="text-ink">mes flojo</b> (
                <Money cents={sum.baseCents} />
                ). Lo que caiga de más no es para gastarlo: es tu colchón para los meses malos.
              </p>
              {sum.extraOverBaseCents > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-emerald-50 p-3 text-sm text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-100">
                  <span>
                    Este mes te cayeron{' '}
                    <Money cents={sum.extraOverBaseCents} className="font-bold" /> de más.
                  </span>
                  {savings ? (
                    <Button
                      size="sm"
                      variant="soft"
                      onClick={() => void setAside(sum.extraOverBaseCents)}
                    >
                      <PiggyBank className="h-4 w-4" /> Apartar en {savings.name}
                    </Button>
                  ) : (
                    <Link to="/metas" className="font-semibold underline">
                      Crear un colchón
                    </Link>
                  )}
                </div>
              )}
            </Card>
          )}

          {sum.sources.map((x) => {
            const info = INCOME_KIND_INFO[x.source.kind];
            const max = Math.max(1, ...x.history.map((h) => h.cents));
            return (
              <Card key={x.source.id} className="space-y-3" aria-label={x.source.name}>
                <div className="flex items-start gap-3">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-surface-2 text-accent-700 dark:text-accent-300">
                    <EmojiIcon emoji={info.icon} className="h-5 w-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-ink">{x.source.name}</p>
                    <p className="text-sm text-muted">
                      {describePayday(x.source.schedule)}
                      {x.source.variable ? ' · el monto cambia' : ''}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-muted">Este mes</p>
                    <Money cents={x.receivedThisMonthCents} className="font-bold text-ink" />
                  </div>
                </div>
                <NextPay source={x.source} sources={sources} txs={txs} today={today} />
                {x.expectedCents > 0 && (
                  <ProgressBar
                    value={percent(x.receivedThisMonthCents, x.expectedCents)}
                    status={x.receivedThisMonthCents >= x.baseCents ? 'ok' : 'accent'}
                    label={`Te ha caído ${percent(x.receivedThisMonthCents, x.expectedCents)} % de lo de un mes normal`}
                  />
                )}
                {x.source.variable && x.history.some((h) => h.cents > 0) && (
                  <div>
                    <div className="flex h-16 items-end gap-1.5" aria-hidden>
                      {x.history.map((h, i) => (
                        <div key={h.month} className="flex flex-1 flex-col items-center gap-1">
                          <div
                            className={cx(
                              'w-full rounded-t-md',
                              i === x.history.length - 1
                                ? 'bg-accent-500'
                                : 'bg-accent-200 dark:bg-accent-900',
                            )}
                            style={{ height: `${Math.max(4, (h.cents / max) * 56)}px` }}
                          />
                        </div>
                      ))}
                    </div>
                    <div className="mt-1 flex gap-1.5 text-[0.65rem] text-muted">
                      {x.history.map((h) => (
                        <span key={h.month} className="flex-1 text-center">
                          {formatMonthKey(h.month, false).slice(0, 3)}
                        </span>
                      ))}
                    </div>
                    {x.avgCents > 0 && (
                      <p className="mt-1 text-xs text-muted">
                        Promedio <Money cents={x.avgCents} /> · el más flojo{' '}
                        <Money cents={x.minCents} /> · el mejor <Money cents={x.maxCents} />
                      </p>
                    )}
                  </div>
                )}
                {x.profitCents !== undefined && (
                  <dl className="grid grid-cols-3 gap-2 rounded-2xl bg-surface-2 p-3 text-sm">
                    <div>
                      <dt className="text-xs text-muted">Ventas</dt>
                      <dd className="font-semibold text-ink">
                        <Money cents={x.receivedThisMonthCents} />
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-muted">Gastos #{x.source.tag}</dt>
                      <dd className="font-semibold text-ink">
                        <Money cents={x.businessExpensesCents ?? 0} />
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-muted">Ganancia</dt>
                      <dd
                        className={cx(
                          'font-bold',
                          x.profitCents >= 0 ? 'text-income' : 'text-rose-600',
                        )}
                      >
                        <Money cents={x.profitCents} signed />
                      </dd>
                    </div>
                  </dl>
                )}
              </Card>
            );
          })}

          {sum.unassignedCents > 0 && (
            <p className="text-sm text-muted">
              Este mes hay <Money cents={sum.unassignedCents} /> de otros ingresos (regalos,
              reembolsos…).{' '}
              <Link to="/movimientos?tipo=income" className="font-medium text-accent-700">
                Verlos
              </Link>
            </p>
          )}

          <Tip emoji="i:sparkles">
            Al anotar, pon el nombre: “+5000 quincena oxxo”, “+3200 comisiones”, “vendí 1200”. Así
            sé de cuál de tus ingresos vino. Para los gastos de cada negocio usa su etiqueta
            (“harina 300 #tortas”).
          </Tip>
        </>
      )}

      <Sheet
        open={!!editing}
        onClose={() => setEditing(null)}
        title="Tus ingresos"
        focusFirstField={false}
        footer={
          <Button
            block
            onClick={() => {
              void saveIncomeSources(editing ?? []).then(() =>
                toast('Listo, guardé tus ingresos.', 'success'),
              );
              setEditing(null);
            }}
          >
            Guardar
          </Button>
        }
      >
        {editing && <IncomeSourcesEditor sources={editing} onChange={setEditing} />}
      </Sheet>
    </div>
  );
}

/** Cuándo cae el siguiente, y cambiarlo solo por esta vez (se atrasó, lo adelantaron…). */
function NextPay({
  source,
  sources,
  txs,
  today,
}: {
  source: IncomeSource;
  sources: IncomeSource[];
  txs: Transaction[];
  today: string;
}) {
  const [date, setDate] = useState<string | null>(null);
  const next = nextIncome([source], today, txs);
  const late = lateIncome(source, sources, txs, today);
  const moved = !!source.nextDate && source.nextDate === next?.date;
  const save = async (nextDate: string | undefined) => {
    setDate(null);
    await saveIncomeSources(sources.map((x) => (x.id === source.id ? { ...x, nextDate } : x)));
    toast(
      nextDate ? `Listo: te espero el ${formatLongDate(nextDate)}` : 'Vuelve a su día de siempre',
    );
  };
  return (
    <div className="space-y-2 rounded-2xl bg-surface-2 p-3 text-sm">
      {late && (
        <p className="text-ink">
          Te tocaba el {formatLongDate(late)} y no lo veo anotado. Si ya cayó, anótalo; si se
          atrasó, pon la nueva fecha.
        </p>
      )}
      <div className="flex items-center justify-between gap-2">
        <span className="text-muted">
          {next ? (
            <>
              Próximo: <b className="font-semibold text-ink">{formatLongDate(next.date)}</b>
              {moved && ' (solo esta vez)'}
            </>
          ) : (
            '¿Sabes cuándo te cae el siguiente?'
          )}
        </span>
        <button
          type="button"
          className="min-h-9 shrink-0 font-semibold text-accent-700 dark:text-accent-300"
          onClick={() => setDate(next?.date ?? addDays(today, 1))}
        >
          {next ? 'Cambiar fecha' : 'Poner fecha'}
        </button>
      </div>
      <Sheet
        open={date !== null}
        onClose={() => setDate(null)}
        title={`¿Cuándo te cae ${source.name}?`}
        focusFirstField={false}
        footer={
          <div className="flex gap-2">
            {source.nextDate && (
              <Button
                variant="secondary"
                className="shrink-0 whitespace-nowrap"
                onClick={() => void save(undefined)}
              >
                Quitar
              </Button>
            )}
            <Button block disabled={!date || date <= today} onClick={() => void save(date!)}>
              Guardar
            </Button>
          </div>
        }
      >
        <Input
          label="Solo esta vez cae el"
          type="date"
          min={addDays(today, 1)}
          value={date ?? ''}
          onChange={(e) => setDate(e.target.value)}
          hint={
            source.schedule.type === 'irregular'
              ? 'Con esto te digo cuánto puedes gastar al día hasta entonces.'
              : 'Los siguientes pagos siguen en sus días de siempre.'
          }
        />
      </Sheet>
    </div>
  );
}

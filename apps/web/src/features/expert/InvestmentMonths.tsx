import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import {
  addMonthsKey,
  formatMonthKey,
  investmentMonth,
  investmentTotals,
  monthKey,
  percent,
  todayISO,
  withMonthValue,
  type Investment,
} from '@fina/core';
import { Button, Card, CardTitle, IconButton, Money, MoneyInput, Sheet, cx } from '@/components/ui';
import { clean, commitWithUndo } from '@/lib/actions';
import { useData } from '@/stores/data';

const pct = (n: number) => `${n > 0 ? '+' : ''}${n}\u00a0%`;

/** Mes pasado, este mes, cuánto rindió y su equivalente al año, de cada inversión. */
export function InvestmentMonths({ list }: { list: Investment[] }) {
  const now = monthKey(todayISO());
  const [month, setMonth] = useState(now);
  const [open, setOpen] = useState(false);
  const rows = list.map((inv) => ({ inv, m: investmentMonth(inv, month) }));
  const noted = rows.filter((r) => r.m.valueCents !== null);
  const total = noted.reduce((s, r) => s + r.m.valueCents!, 0);
  const gain = noted.reduce((s, r) => s + (r.m.yieldCents ?? 0), 0);
  const history = investmentTotals(list, now);
  const max = Math.max(...history.map((h) => h.valueCents), 1);

  return (
    <>
      <Card className="space-y-3">
        <div className="flex items-center justify-between">
          <IconButton label="Mes anterior" onClick={() => setMonth(addMonthsKey(month, -1))}>
            <ChevronLeft className="h-5 w-5" />
          </IconButton>
          <p className="font-semibold text-ink">{formatMonthKey(month)}</p>
          <IconButton
            label="Mes siguiente"
            disabled={month >= now}
            onClick={() => setMonth(addMonthsKey(month, 1))}
            className="disabled:opacity-30"
          >
            <ChevronRight className="h-5 w-5" />
          </IconButton>
        </div>
        {noted.length > 0 && (
          <p className="text-center text-sm text-muted">
            Rindieron{' '}
            <Money
              cents={gain}
              signed
              className={cx('text-lg font-bold', gain >= 0 ? 'text-income' : 'text-rose-600')}
            />
          </p>
        )}
        <div className="divide-y divide-line">
          {rows.map(({ inv, m }) => (
            <div key={inv.id} className="py-2.5 text-sm">
              <div className="flex justify-between gap-3">
                <span className="font-medium text-ink">
                  {inv.name}
                  {m.valueCents !== null && total > 0 && (
                    <span className="text-muted">
                      {' '}
                      · {percent(m.valueCents, total)} % del total
                    </span>
                  )}
                </span>
                {m.valueCents !== null ? (
                  <Money cents={m.valueCents} className="font-semibold text-ink" />
                ) : (
                  <span className="text-muted">Sin anotar</span>
                )}
              </div>
              {m.yieldCents !== null ? (
                <p className="text-muted">
                  Antes <Money cents={m.previousCents!} />
                  {m.addedCents > 0 && (
                    <>
                      {' '}
                      · metiste <Money cents={m.addedCents} />
                    </>
                  )}{' '}
                  · rindió{' '}
                  <Money
                    cents={m.yieldCents}
                    signed
                    className={m.yieldCents >= 0 ? 'text-income' : 'text-rose-600'}
                  />{' '}
                  ({pct(m.monthlyPct!)} al mes, {pct(m.annualPct!)} al año)
                </p>
              ) : (
                m.valueCents !== null && (
                  <p className="text-muted">Desde el próximo mes verás cuánto rinde.</p>
                )
              )}
            </div>
          ))}
        </div>
        <Button block variant="soft" onClick={() => setOpen(true)}>
          Anotar cómo cerró {formatMonthKey(month)}
        </Button>
      </Card>
      {history.length > 1 && (
        <Card>
          <CardTitle>Todo junto, mes a mes</CardTitle>
          <ul className="space-y-2">
            {history.map((h) => (
              <li key={h.month} className="text-sm">
                <div className="flex justify-between">
                  <span className="text-muted">{formatMonthKey(h.month)}</span>
                  <Money cents={h.valueCents} className="font-semibold text-ink" />
                </div>
                <div className="mt-1 h-2 rounded-full bg-surface-2" aria-hidden>
                  <div
                    className="h-full rounded-full bg-accent-500"
                    style={{ width: `${(h.valueCents / max) * 100}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
        </Card>
      )}
      {open && <CloseMonth list={list} month={month} onClose={() => setOpen(false)} />}
    </>
  );
}

/** Todas tus inversiones en una sola hoja: copias el saldo de cada app y listo. */
function CloseMonth({
  list,
  month,
  onClose,
}: {
  list: Investment[];
  month: string;
  onClose: () => void;
}) {
  const [values, setValues] = useState<Record<string, number>>(() =>
    Object.fromEntries(
      list.flatMap((i) => {
        const v = investmentMonth(i, month).valueCents;
        return v === null ? [] : [[i.id, v]];
      }),
    ),
  );
  function save() {
    const docs = useData.getState().data.investments;
    const changes = docs.flatMap((doc) => {
      const v = values[doc.id];
      if (!v || investmentMonth(doc, month).valueCents === v) return [];
      const before = clean(doc) as Investment;
      const after = {
        ...withMonthValue(before, month, v, todayISO()),
        updatedAt: new Date().toISOString(),
      };
      return [{ space: doc.space, col: 'investments' as const, before, after }];
    });
    if (changes.length) void commitWithUndo(changes, `Listo: ${formatMonthKey(month)}`);
    onClose();
  }
  return (
    <Sheet
      open
      onClose={onClose}
      title={`¿Cómo cerró ${formatMonthKey(month)}?`}
      footer={
        <Button block onClick={save}>
          Guardar
        </Button>
      }
    >
      <div className="space-y-3">
        <p className="text-sm text-muted">
          Copia el saldo que marca cada app. Las que dejes vacías no cambian.
        </p>
        {list.map((i) => (
          <MoneyInput
            key={i.id}
            label={i.name}
            value={values[i.id] ?? 0}
            onChange={(v) => setValues({ ...values, [i.id]: v })}
          />
        ))}
      </div>
    </Sheet>
  );
}

import { fixedTerm, formatLongDate, INTEREST_WITHHOLDING_RATE } from '@fina/core';
import { Card, Input, Money, MoneyInput, PageHeader, Segmented, Tip } from '@/components/ui';
import { useToday } from '@/lib/finance';
import { useStored } from './useStored';

const num = (s: string, max: number) => Math.min(max, Math.max(0, Number(s) || 0));

/** Inversión a plazo (pagaré, CETES…): lo que ganas ya descontando el impuesto. */
export default function FixedTermPage() {
  const today = useToday();
  const [v, setV] = useStored('fina:plazo', {
    amount: 1000000,
    rate: '9',
    days: '90',
    tax: String(Math.round(INTEREST_WITHHOLDING_RATE * 10000) / 100),
    kind: 'simple' as 'simple' | 'daily',
  });
  const r = fixedTerm({
    amountCents: v.amount,
    annualRate: num(v.rate, 100) / 100,
    days: num(v.days, 3650),
    startDate: today,
    daily: v.kind === 'daily',
    withholdingRate: num(v.tax, 100) / 100,
  });
  return (
    <div className="space-y-4">
      <PageHeader
        title="Inversión a plazo"
        subtitle="Cuánto te queda al final, ya con el impuesto descontado."
        back
      />
      <Card className="space-y-4">
        <MoneyInput
          label="¿Cuánto inviertes?"
          value={v.amount}
          onChange={(amount) => setV({ ...v, amount })}
        />
        <div className="grid grid-cols-2 gap-3">
          <Input
            label="Tasa anual (%)"
            type="number"
            inputMode="decimal"
            step="0.01"
            value={v.rate}
            onChange={(e) => setV({ ...v, rate: e.target.value })}
          />
          <Input
            label="Plazo (días)"
            type="number"
            inputMode="numeric"
            value={v.days}
            onChange={(e) => setV({ ...v, days: e.target.value })}
          />
        </div>
        <Segmented
          label="Tipo de interés"
          value={v.kind}
          onChange={(kind) => setV({ ...v, kind })}
          options={[
            { value: 'simple', label: 'Simple' },
            { value: 'daily', label: 'Se reinvierte diario' },
          ]}
        />
        <Input
          label="Impuesto que retienen al año (%)"
          type="number"
          inputMode="decimal"
          step="0.01"
          value={v.tax}
          onChange={(e) => setV({ ...v, tax: e.target.value })}
          hint="En 2027 es 0.68 % anual sobre lo que inviertes, por los días que dure."
        />
      </Card>
      <Card className="space-y-3" aria-label="Resultado">
        <div>
          <p className="text-sm text-muted">Te quedan de ganancia</p>
          <Money cents={r.netCents} className="text-3xl font-bold text-ink" />
          <p className="text-sm text-muted">
            el {formatLongDate(r.endDate)} recibes{' '}
            <Money cents={v.amount + r.netCents} className="font-semibold text-ink" />
          </p>
        </div>
        <dl className="space-y-1.5 text-sm">
          <div className="flex justify-between gap-3">
            <dt className="text-muted">Rendimiento</dt>
            <dd>
              <Money cents={r.interestCents} className="font-medium text-ink" />
            </dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-muted">Impuesto retenido</dt>
            <dd>
              <Money cents={-r.taxCents} className="font-medium text-ink" />
            </dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-muted">Tasa que te queda al año</dt>
            <dd className="font-medium text-ink">{(r.netAnnualRate * 100).toFixed(2)} %</dd>
          </div>
        </dl>
      </Card>
      <Tip>
        Es una estimación. Lo retenido es un adelanto de tu impuesto: puede cambiar en tu
        declaración anual.
      </Tip>
    </div>
  );
}

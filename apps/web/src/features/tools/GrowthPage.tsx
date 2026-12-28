import { growthScenarios } from '@fina/core';
import { Card, Input, Money, MoneyInput, PageHeader, Segmented, Tip } from '@/components/ui';
import { useStored } from './useStored';

const round = (cents: number) => Math.round(cents / 100) * 100;

/** ¿Cuánto junto si invierto? Cuatro caminos lado a lado. */
export default function GrowthPage() {
  const [v, setV] = useStored('fina:invertir', {
    initial: 1000000,
    monthly: 200000,
    rate: '8',
    raise: '5',
    years: '10',
    kind: 'compound' as 'compound' | 'simple',
  });
  const num = (s: string, max: number) => Math.min(max, Math.max(0, Number(s) || 0));
  const list = growthScenarios({
    initialCents: v.initial,
    monthlyCents: v.monthly,
    annualRate: num(v.rate, 100) / 100,
    yearlyRaise: num(v.raise, 100) / 100,
    years: num(v.years, 60),
    compound: v.kind === 'compound',
  });
  const best = Math.max(...list.map((x) => x.result.valueCents), 1);
  return (
    <div className="space-y-4">
      <PageHeader
        title="¿Cuánto junto si invierto?"
        subtitle="Cuatro caminos con tus números, uno junto al otro."
        back
      />
      <Card className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <MoneyInput
            label="Para empezar"
            value={v.initial}
            onChange={(initial) => setV({ ...v, initial })}
          />
          <MoneyInput
            label="Pones al mes"
            value={v.monthly}
            onChange={(monthly) => setV({ ...v, monthly })}
          />
          <Input
            label="Rinde al año (%)"
            type="number"
            inputMode="decimal"
            step="0.1"
            value={v.rate}
            onChange={(e) => setV({ ...v, rate: e.target.value })}
          />
          <Input
            label="Cuántos años"
            type="number"
            inputMode="numeric"
            max={60}
            value={v.years}
            onChange={(e) => setV({ ...v, years: e.target.value })}
          />
        </div>
        <Input
          label="Cada año subes lo que pones (%)"
          type="number"
          inputMode="decimal"
          value={v.raise}
          onChange={(e) => setV({ ...v, raise: e.target.value })}
        />
        <Segmented
          label="Tipo de interés"
          value={v.kind}
          onChange={(kind) => setV({ ...v, kind })}
          options={[
            { value: 'compound', label: 'Reinvierto (compuesto)' },
            { value: 'simple', label: 'Simple' },
          ]}
        />
      </Card>
      {list.map(({ id, label, result }) => (
        <Card key={id} className="space-y-2">
          <div className="flex items-baseline justify-between gap-3">
            <p className="font-semibold text-ink">{label}</p>
            <Money cents={round(result.valueCents)} className="text-xl font-bold text-ink" />
          </div>
          <div className="flex h-3 overflow-hidden rounded-full bg-surface-2" aria-hidden>
            <div
              className="bg-accent-600"
              style={{ width: `${(result.contributedCents / best) * 100}%` }}
            />
            <div
              className="bg-emerald-500"
              style={{ width: `${(result.gainCents / best) * 100}%` }}
            />
          </div>
          <p className="text-sm text-muted">
            Tú pones <Money cents={round(result.contributedCents)} /> y ganas{' '}
            <Money cents={round(result.gainCents)} />. Daría cerca de{' '}
            <Money cents={round(result.monthlyIncomeCents)} /> al mes sin tocar lo juntado.
          </p>
        </Card>
      ))}
      <Tip>
        Es una estimación: el rendimiento cambia y no está garantizado. Tampoco descuenta impuestos
        ni la inflación.
      </Tip>
    </div>
  );
}

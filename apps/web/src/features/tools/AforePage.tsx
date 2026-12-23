import { Link } from 'react-router';
import {
  aforeContributionPct,
  aforeProjection,
  aforeVoluntaryFor,
  formatMoney,
  todayISO,
} from '@fina/core';
import { useMonthlyIncome } from '@/lib/saving';
import { Card, Input, MoneyInput, PageHeader, Segmented, Select, Tip } from '@/components/ui';
import { useStored } from './useStored';

/** En pesos cerrados: es una estimación, los centavos sobran. */
const pesos = (cents: number) => formatMoney(Math.round(cents / 100) * 100);

const DENSITY = [
  { value: '1', label: 'Siempre' },
  { value: '0.75', label: 'Casi siempre' },
  { value: '0.5', label: 'La mitad' },
] as const;

/** Mi retiro (Afore): cuánto podrías recibir de pensión y cómo subirla. */
export default function AforePage() {
  const income = useMonthlyIncome();
  const year = Number(todayISO().slice(0, 4));
  const [v, setV] = useStored('fina:afore', {
    age: 30,
    retireAge: 65,
    salary: income,
    balance: 0,
    voluntary: 0,
    density: '1' as (typeof DENSITY)[number]['value'],
    ret: '0.035',
    goalPct: 70,
  });
  const salary = v.salary || income;
  const input = {
    age: v.age,
    retireAge: v.retireAge,
    monthlySalaryCents: salary,
    balanceCents: v.balance,
    voluntaryMonthlyCents: v.voluntary,
    realReturn: Number(v.ret),
    density: Number(v.density),
    year,
  };
  const valid = salary > 0 && v.age >= 15 && v.age < v.retireAge;
  const r = valid ? aforeProjection(input) : null;
  const goalCents = Math.round((salary * v.goalPct) / 100);
  const need = valid ? aforeVoluntaryFor(input, goalCents) : null;

  return (
    <div className="space-y-4">
      <PageHeader title="Mi retiro (Afore)" subtitle="Cuánto podrías recibir de pensión y cómo subirla." back />
      <Card className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <Input
            label="Tu edad"
            type="number"
            inputMode="numeric"
            min={15}
            max={75}
            value={String(v.age || '')}
            onChange={(e) => setV({ ...v, age: Math.min(75, Math.max(0, Number(e.target.value) || 0)) })}
          />
          <Select
            label="Te quieres retirar a los"
            value={String(v.retireAge)}
            onChange={(e) => setV({ ...v, retireAge: Number(e.target.value) })}
            options={[60, 62, 65, 68, 70].map((a) => ({ value: String(a), label: `${a} años` }))}
          />
        </div>
        <MoneyInput
          label="Tu sueldo mensual (bruto)"
          value={salary}
          onChange={(c) => setV({ ...v, salary: c })}
          hint="El que viene en tu recibo antes de impuestos."
        />
        <MoneyInput
          label="Lo que ya tienes en tu Afore"
          value={v.balance}
          onChange={(c) => setV({ ...v, balance: c })}
          hint="Lo ves en la app AforeMóvil o en tu estado de cuenta. Si no sabes, déjalo en $0."
        />
        <MoneyInput
          label="Ahorro voluntario al mes"
          value={v.voluntary}
          onChange={(c) => setV({ ...v, voluntary: c })}
          hint="Lo que tú pones aparte de lo que pone la ley. Puede ser $0."
        />
        <div>
          <p className="mb-1.5 text-sm font-medium text-ink">
            ¿Qué tanto vas a tener trabajo formal (con IMSS)?
          </p>
          <Segmented
            label="¿Qué tanto vas a tener trabajo formal?"
            value={v.density}
            onChange={(d) => setV({ ...v, density: d })}
            options={DENSITY.map((d) => ({ value: d.value, label: d.label }))}
          />
        </div>
        <Select
          label="Rendimiento de tu Afore (ya sin inflación)"
          value={v.ret}
          onChange={(e) => setV({ ...v, ret: e.target.value })}
          options={[
            { value: '0.025', label: '2.5 % al año (bajo)' },
            { value: '0.035', label: '3.5 % al año (normal)' },
            { value: '0.045', label: '4.5 % al año (alto)' },
          ]}
        />
      </Card>

      {r && (
        <Card className="space-y-3 bg-accent-50/60 dark:bg-accent-950/30" aria-live="polite">
          <div>
            <p className="text-sm text-muted">Tu pensión aproximada, en pesos de hoy</p>
            <p className="text-3xl font-bold text-ink">
              {pesos(r.monthlyPensionCents)}
              <span className="text-base font-medium text-muted"> al mes</span>
            </p>
            <p className="text-sm text-ink">
              Es el <b>{r.replacementPct} %</b> de tu sueldo de hoy. Juntarías{' '}
              <b>{pesos(r.balanceCents)}</b> en {r.years} años.
            </p>
          </div>
          <ul className="divide-y divide-line rounded-2xl bg-surface p-3 text-sm">
            {(
              [
                ['Lo que ya tenías', Math.max(0, v.balance)],
                ['Lo que pone la ley (tú, tu patrón y el gobierno)', r.fromMandatoryCents],
                ['Lo que pones tú de más', r.fromVoluntaryCents],
                ['Lo que ganan tus ahorros', r.fromReturnsCents],
              ] as const
            ).map(([label, cents]) => (
              <li key={label} className="flex justify-between gap-3 py-1.5">
                <span className="text-muted">{label}</span>
                <span className="font-semibold text-ink">{pesos(cents)}</span>
              </li>
            ))}
          </ul>
          <p className="text-sm text-ink">
            Con <b>$500 más al mes</b> de ahorro voluntario, tu pensión subiría unos{' '}
            <b>{pesos(r.extraPer500Cents)}</b> al mes.
          </p>
        </Card>
      )}

      {r && (
        <Card className="space-y-3">
          <Select
            label="¿Qué pensión te gustaría? (como parte de tu sueldo)"
            value={String(v.goalPct)}
            onChange={(e) => setV({ ...v, goalPct: Number(e.target.value) })}
            options={[50, 60, 70, 80, 100].map((p) => ({
              value: String(p),
              label: `${p} % · ${pesos((salary * p) / 100)} al mes`,
            }))}
          />
          <p className="text-sm text-ink">
            {need === 0 ? (
              <>Con lo que llevas, ya llegarías a esa pensión.</>
            ) : need ? (
              <>
                Necesitas ahorrar unos <b>{pesos(need)} al mes</b> de forma voluntaria (en total).
              </>
            ) : (
              <>Con este plazo es muy difícil llegar; prueba retirarte más tarde o una meta más baja.</>
            )}
          </p>
        </Card>
      )}

      <Tip>
        Es una estimación para quienes empezaron a cotizar en el IMSS después del 1 de julio de 1997
        (Ley 97). Supone que tu sueldo sube igual que la inflación. Lo que pone la ley sube cada año
        hasta 2030: este año es cerca del {aforeContributionPct(year).toLocaleString('es-MX')} % de tu
        sueldo y llegará a unos 15 %. Si empezaste antes de julio de 1997 (Ley 73), tu pensión se
        calcula distinto: pide tu cálculo en el IMSS. Si ganas poco, el Fondo de Pensiones para el
        Bienestar podría completar tu pensión.{' '}
        <Link to="/aprende/afore" className="font-semibold text-accent-700">
          Aprende sobre tu Afore
        </Link>
      </Tip>
    </div>
  );
}

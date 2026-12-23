import { useState } from 'react';
import { Link } from 'react-router';
import { aguinaldo, formatLongDate, formatMoney, todayISO } from '@fina/core';
import { useData } from '@/stores/data';
import { Card, Input, MoneyInput, PageHeader, Select, Stat, Tip } from '@/components/ui';

/** ¿Cuánto me toca de aguinaldo? (Ley Federal del Trabajo, art. 87). */
export default function AguinaldoPage() {
  const income = useData((s) => s.profile?.monthlyIncomeCents ?? 0);
  const today = todayISO();
  const year = Number(today.slice(0, 4));
  const [salary, setSalary] = useState(income);
  const [days, setDays] = useState(15);
  const [start, setStart] = useState(`${year - 1}-01-01`);
  const r = aguinaldo({ monthlySalaryCents: salary, aguinaldoDays: days, startDate: start, year });
  return (
    <div className="space-y-4">
      <PageHeader title="Mi aguinaldo" subtitle="Cuánto te toca y para cuándo." back />
      <Card className="space-y-4">
        <MoneyInput
          label="Tu sueldo mensual (bruto)"
          value={salary}
          onChange={setSalary}
          hint="El sueldo antes de impuestos, como viene en tu recibo."
        />
        <Select
          label="Días de aguinaldo"
          value={String(days)}
          onChange={(e) => setDays(Number(e.target.value))}
          options={[15, 20, 25, 30, 40].map((d) => ({
            value: String(d),
            label: d === 15 ? '15 días (lo mínimo por ley)' : `${d} días`,
          }))}
        />
        <Input
          label="¿Cuándo entraste a trabajar ahí?"
          type="date"
          value={start}
          onChange={(e) => e.target.value && setStart(e.target.value)}
        />
      </Card>
      {salary > 0 && (
        <Card className="bg-accent-50/60 dark:bg-accent-950/30">
          <p className="text-sm text-muted">Te toca aproximadamente</p>
          <p className="text-3xl font-bold text-ink">{formatMoney(r.aguinaldoCents)}</p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Stat label="Salario diario" value={formatMoney(r.dailySalaryCents)} />
            <Stat
              label="Días trabajados este año"
              value={`${r.daysWorked}`}
              hint={r.proportion < 1 ? 'te toca la parte proporcional' : 'año completo'}
            />
          </div>
          <p className="mt-3 text-sm text-ink">
            Te lo deben pagar a más tardar el <b>{formatLongDate(r.deadline)}</b>.
          </p>
        </Card>
      )}
      <Tip>
        Es el monto bruto: una parte está libre de impuestos (hasta 30 UMA) y del resto te pueden
        retener ISR. ¿Qué hacer con él?{' '}
        <Link to="/aprende/aguinaldo" className="font-semibold text-accent-700">
          Lee “Cómo repartir tu aguinaldo”
        </Link>
        .
      </Tip>
    </div>
  );
}

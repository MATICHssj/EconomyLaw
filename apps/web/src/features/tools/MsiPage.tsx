import { useState } from 'react';
import { Link } from 'react-router';
import { formatMoney, msiVsCash, todayISO } from '@fina/core';
import { Card, Input, MoneyInput, PageHeader, Select, Stat, Tip } from '@/components/ui';
import { useData } from '@/stores/data';

/** ¿Me conviene a meses sin intereses o de contado? */
export default function MsiPage() {
  const [price, setPrice] = useState(1200000);
  const [months, setMonths] = useState(12);
  const [discount, setDiscount] = useState(0);
  // Lo que gana tu dinero mientras tanto: tu cuenta con mejor rendimiento (o 7 % de referencia).
  const best = useData((s) => Math.max(0, ...s.data.accounts.map((a) => a.yieldRate ?? 0)));
  const [rate, setRate] = useState(() => (best > 0 ? Math.round(best * 1000) / 10 : 7));
  const r = msiVsCash({
    priceCents: price,
    months,
    cashDiscountPct: discount,
    annualRate: rate / 100,
    today: todayISO(),
  });
  return (
    <div className="space-y-4">
      <PageHeader title="¿MSI o de contado?" subtitle="Te digo qué conviene más." back />
      <Card className="space-y-4">
        <MoneyInput label="Precio" value={price} onChange={setPrice} />
        <Select
          label="Meses sin intereses"
          value={String(months)}
          onChange={(e) => setMonths(Number(e.target.value))}
          options={[3, 6, 9, 12, 18, 24].map((m) => ({ value: String(m), label: `${m} MSI` }))}
        />
        <div className="grid grid-cols-2 gap-3">
          <Input
            label="Descuento de contado (%)"
            inputMode="decimal"
            value={String(discount)}
            onChange={(e) => setDiscount(Math.min(90, Math.max(0, Number(e.target.value) || 0)))}
          />
          <Input
            label="Tu dinero rinde al año (%)"
            inputMode="decimal"
            value={String(rate)}
            onChange={(e) => setRate(Math.min(50, Math.max(0, Number(e.target.value) || 0)))}
            hint="Ej. lo que da tu cuenta o CETES."
          />
        </div>
      </Card>
      {price > 0 && (
        <Card className="bg-accent-50/60 dark:bg-accent-950/30">
          <p className="text-sm text-muted">Conviene</p>
          <p className="text-2xl font-bold text-ink">
            {r.best === 'msi'
              ? 'A meses sin intereses'
              : r.best === 'cash'
                ? 'De contado'
                : 'Da prácticamente igual'}
          </p>
          {r.best !== 'same' && (
            <p className="text-sm text-muted">
              Te ahorras ~{formatMoney(Math.abs(r.advantageMsiCents))} en dinero de hoy.
            </p>
          )}
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Stat
              label="Pago mensual"
              value={formatMoney(r.monthlyCents)}
              hint={`${months} meses`}
            />
            <Stat label="De contado" value={formatMoney(r.cashCents)} />
          </div>
        </Card>
      )}
      <Tip>
        Los MSI solo convienen si <b>pagas el total de tu tarjeta cada mes</b>; si no, pierdes la
        ventaja y pagas intereses. Que la suma de tus MSI no pase del 10–15 % de tu ingreso.{' '}
        <Link to="/aprende/msi" className="font-semibold text-accent-700">
          Más sobre MSI
        </Link>
        .
      </Tip>
    </div>
  );
}

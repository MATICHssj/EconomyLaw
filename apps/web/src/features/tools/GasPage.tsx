import { useState } from 'react';
import { Fuel } from 'lucide-react';
import { addDays, formatLongDate, formatMoney, fuelEstimate, todayISO } from '@fina/core';
import { useUI } from '@/stores/ui';
import {
  Button,
  Card,
  Input,
  Money,
  MoneyInput,
  PageHeader,
  Segmented,
  Stat,
  Tip,
  cx,
} from '@/components/ui';
import { useStored } from './useStored';

interface Car {
  tankLiters: number;
  totalBars: number;
  kmPerLiter: number;
  kmPerDay: number;
  pricePerLiterCents: number;
}

const DEFAULT_CAR: Car = {
  tankLiters: 45,
  totalBars: 8,
  kmPerLiter: 12,
  kmPerDay: 30,
  pricePerLiterCents: 2400,
};

/** "¿Cuánto me dura la gasolina?" con las rayas del tanque. */
export default function GasPage() {
  const [car, setCar] = useStored<Car>('fina:car', DEFAULT_CAR);
  const [barsNow, setBarsNow] = useState(2);
  const [loadMode, setLoadMode] = useState<'pesos' | 'fill' | 'none'>('pesos');
  const [pesos, setPesos] = useState(50000);
  const today = todayISO();
  const r = fuelEstimate({
    ...car,
    barsNow,
    load:
      loadMode === 'fill'
        ? { fill: true }
        : loadMode === 'pesos'
          ? { pesosCents: pesos }
          : undefined,
  });
  const set = (patch: Partial<Car>) => setCar({ ...car, ...patch });
  const num = (v: string, min = 0) => Math.max(min, Number(v.replace(',', '.')) || 0);

  return (
    <div className="space-y-4">
      <PageHeader title="Gasolina" subtitle="¿Cuánto me dura y cuándo vuelvo a cargar?" back />

      <Card>
        <p className="mb-2 font-semibold text-ink">¿Cuántas rayas marca tu tanque ahora?</p>
        <div className="flex gap-1.5" role="radiogroup" aria-label="Rayas del tanque">
          {Array.from({ length: car.totalBars }, (_, i) => i + 1).map((b) => (
            <button
              key={b}
              type="button"
              role="radio"
              aria-checked={barsNow === b}
              aria-label={`${b} de ${car.totalBars} rayas`}
              onClick={() => setBarsNow(barsNow === b ? b - 1 : b)}
              className={cx(
                'h-10 flex-1 rounded-md border transition',
                b <= barsNow
                  ? b <= 1
                    ? 'border-amber-500 bg-amber-400'
                    : 'border-accent-600 bg-accent-500'
                  : 'border-line bg-surface-2',
              )}
            />
          ))}
        </div>
        <p className="mt-1 flex justify-between text-xs text-muted">
          <span>Vacío</span>
          <span>
            {barsNow} de {car.totalBars} rayas · {r.litersNow} L
          </span>
          <span>Lleno</span>
        </p>

        <div className="mt-4">
          <Segmented
            label="¿Vas a cargar?"
            value={loadMode}
            onChange={setLoadMode}
            options={[
              { value: 'pesos', label: 'Por monto' },
              { value: 'fill', label: 'Lleno' },
              { value: 'none', label: 'No' },
            ]}
          />
        </div>
        {loadMode === 'pesos' && (
          <div className="mt-3">
            <MoneyInput label="¿Cuánto vas a poner?" value={pesos} onChange={setPesos} />
            <div className="mt-2 flex flex-wrap gap-2">
              {[20000, 30000, 50000, 80000].map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setPesos(v)}
                  className={cx(
                    'rounded-full border px-3 py-1 text-sm',
                    pesos === v
                      ? 'border-accent-500 bg-accent-50 text-accent-800 dark:bg-accent-950'
                      : 'border-line',
                  )}
                >
                  {formatMoney(v)}
                </button>
              ))}
            </div>
          </div>
        )}
      </Card>

      <Card className="bg-accent-50/60 dark:bg-accent-950/30">
        <div className="flex items-center gap-3">
          <Fuel className="h-7 w-7 text-accent-600" strokeWidth={1.75} />
          <div>
            <p className="text-sm text-muted">
              {loadMode === 'none' ? 'Con lo que tienes' : 'Después de cargar'} ({r.barsAfter}{' '}
              rayas, {r.litersAfter} L)
            </p>
            <p className="text-2xl font-bold text-ink">
              Te dura ~{Math.floor(r.daysLeft)} {Math.floor(r.daysLeft) === 1 ? 'día' : 'días'}
            </p>
          </div>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <Stat label="Te alcanza para" value={`${r.rangeKm.toLocaleString('es-MX')} km`} />
          <Stat
            label="Vuelve a cargar"
            value={formatLongDate(addDays(today, Math.max(0, Math.floor(r.daysUntilReserve))))}
            hint="antes de quedarte en 1 raya"
          />
          <Stat label="Llenarlo ahora costaría" value={<Money cents={r.fillCostCents} />} />
          <Stat
            label="Al mes gastas en gasolina"
            value={<Money cents={r.monthlyCostCents} />}
            hint={`${formatMoney(r.costPerKmCents)} por km`}
          />
        </div>
        {r.overflowCents > 0 && (
          <p className="mt-2 text-sm text-amber-700 dark:text-amber-400">
            Con ese monto se llena antes: te sobrarían {formatMoney(r.overflowCents)}.
          </p>
        )}
        {loadMode !== 'none' && (
          <Button
            className="mt-3"
            block
            onClick={() =>
              useUI
                .getState()
                .openCapture(
                  `gasolina ${((loadMode === 'fill' ? r.fillCostCents : pesos - r.overflowCents) / 100).toFixed(0)}`,
                )
            }
          >
            Anotar esta carga
          </Button>
        )}
      </Card>

      <Card>
        <p className="mb-3 font-semibold text-ink">Tu coche (se guarda en este teléfono)</p>
        <div className="grid grid-cols-2 gap-3">
          <Input
            label="Tanque (litros)"
            inputMode="decimal"
            value={String(car.tankLiters)}
            onChange={(e) => set({ tankLiters: num(e.target.value, 1) })}
          />
          <Input
            label="Rayas cuando está lleno"
            inputMode="numeric"
            value={String(car.totalBars)}
            onChange={(e) => {
              const totalBars = Math.min(20, Math.max(2, Math.round(num(e.target.value, 2))));
              set({ totalBars });
              setBarsNow(Math.min(barsNow, totalBars));
            }}
          />
          <Input
            label="Rendimiento (km por litro)"
            inputMode="decimal"
            value={String(car.kmPerLiter)}
            onChange={(e) => set({ kmPerLiter: num(e.target.value, 1) })}
          />
          <Input
            label="Km que manejas al día"
            inputMode="decimal"
            value={String(car.kmPerDay)}
            onChange={(e) => set({ kmPerDay: num(e.target.value, 1) })}
          />
          <MoneyInput
            label="Precio por litro"
            value={car.pricePerLiterCents}
            onChange={(v) => set({ pricePerLiterCents: v })}
          />
        </div>
      </Card>
      <Tip>
        ¿No sabes tu rendimiento? Llena el tanque, pon el odómetro en 0 y cuando vuelvas a llenar
        divide los km recorridos entre los litros que cargaste. Un coche compacto en ciudad suele
        dar de 10 a 14 km por litro.
      </Tip>
    </div>
  );
}

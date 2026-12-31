import { useState } from 'react';
import { Link } from 'react-router';
import { CircleCheck, CircleX, Clock } from 'lucide-react';
import {
  daysInMonth,
  newId,
  newWish,
  purchaseCheck,
  splitGroupsOf,
  todayISO,
  type PurchaseVerdict,
} from '@fina/core';
import { saveDoc } from '@/lib/actions';
import { useFinance } from '@/lib/finance';
import { useData } from '@/stores/data';
import { useUI } from '@/stores/ui';
import {
  Button,
  Card,
  Chip,
  Input,
  MoneyInput,
  PageHeader,
  Segmented,
  Tip,
  cx,
} from '@/components/ui';
import { useWorkTime } from './useWork';

const MSI = [3, 6, 9, 12, 18, 24];

const VERDICT_STYLE: Record<PurchaseVerdict, { box: string; icon: typeof CircleCheck }> = {
  yes: {
    box: 'border-emerald-200 bg-emerald-50 dark:border-emerald-900 dark:bg-emerald-950/40',
    icon: CircleCheck,
  },
  wait: {
    box: 'border-amber-200 bg-amber-50 dark:border-amber-900 dark:bg-amber-950/40',
    icon: Clock,
  },
  no: {
    box: 'border-rose-200 bg-rose-50 dark:border-rose-900 dark:bg-rose-950/40',
    icon: CircleX,
  },
};

/** ¿Me lo compro? Te dice si te alcanza sin descuidar tus pagos, y si no, cuándo sí. */
export default function BuyCheckPage() {
  const f = useFinance();
  const settings = useData((s) => s.settings);
  const work = useWorkTime();
  const openCapture = useUI((s) => s.openCapture);
  const [name, setName] = useState('');
  const [price, setPrice] = useState(0);
  const [mode, setMode] = useState<'cash' | 'msi'>('cash');
  const [months, setMonths] = useState(6);
  const [decided, setDecided] = useState<string | null>(null);

  // Con cuánto cuentas: con cuentas, lo que tienes menos lo apartado para pagos.
  // Sin cuentas: lo que te entra al mes menos lo que llevas utilizado.
  const withAccounts = f.hasAccounts && f.available > 0;
  const income = work.income || f.monthSummary.incomeCents;
  const freeCents = withAccounts
    ? f.available - f.committed
    : Math.max(0, income - f.monthSummary.spentCents);
  const days = withAccounts
    ? f.safe.days
    : Math.max(
        1,
        daysInMonth(Number(f.today.slice(0, 4)), Number(f.today.slice(5, 7))) -
          Number(f.today.slice(8)) +
          1,
      );
  const savePct =
    settings.budgetMethod === 'split'
      ? splitGroupsOf(settings.budgetSplit)
          .filter((g) => g.kind === 'savings')
          .reduce((s, g) => s + g.pct, 0) || 10
      : 10;
  const check =
    price > 0
      ? purchaseCheck({
          priceCents: price,
          freeCents,
          days,
          monthlyIncomeCents: income,
          hoursPerWeek: work.hours,
          monthlySaveCents: Math.round((income * savePct) / 100),
          msiMonths: mode === 'msi' ? months : 0,
          msiMonthlyCents: f.debt.monthlyCents,
        })
      : null;
  const label = name.trim() || 'Compra';
  const style = check ? VERDICT_STYLE[check.verdict] : null;
  const Icon = style?.icon ?? CircleCheck;

  const reset = (msg: string) => {
    setDecided(msg);
    setName('');
    setPrice(0);
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="¿Me lo compro?"
        subtitle="Te digo si te alcanza sin descuidar tus pagos."
        back
      />
      <Card className="space-y-4">
        <Input
          label="¿Qué quieres comprar?"
          value={name}
          maxLength={60}
          placeholder="Ej. audífonos"
          onChange={(e) => {
            setName(e.target.value);
            setDecided(null);
          }}
        />
        <MoneyInput
          label="¿Cuánto cuesta?"
          value={price}
          onChange={(v) => {
            setPrice(v);
            setDecided(null);
          }}
        />
        <div>
          <p className="mb-1.5 text-sm font-medium text-ink">¿Cómo lo pagarías?</p>
          <Segmented
            label="¿Cómo lo pagarías?"
            value={mode}
            onChange={setMode}
            options={[
              { value: 'cash', label: 'De contado' },
              { value: 'msi', label: 'A meses sin intereses' },
            ]}
          />
        </div>
        {mode === 'msi' && (
          <div className="flex flex-wrap gap-2" role="group" aria-label="¿A cuántos meses?">
            {MSI.map((m) => (
              <Chip key={m} active={months === m} onClick={() => setMonths(m)}>
                {m} meses
              </Chip>
            ))}
          </div>
        )}
      </Card>

      {decided && (
        <Card className="border-emerald-200 bg-emerald-50 text-sm text-ink dark:border-emerald-900 dark:bg-emerald-950/40">
          {decided}{' '}
          <Link to="/deseos" className="font-semibold text-accent-700">
            Ver mi lista
          </Link>
        </Card>
      )}

      {check && style && (
        <section aria-live="polite" className={cx('space-y-3 rounded-2xl border p-4', style.box)}>
          <div className="flex items-center gap-2">
            <Icon className="h-7 w-7 shrink-0 text-ink/80" strokeWidth={1.75} aria-hidden />
            <h2 className="text-xl font-bold text-ink">{check.title}</h2>
          </div>
          <ul className="list-disc space-y-1 pl-5 text-sm text-ink">
            {check.reasons.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-2 pt-1">
            <Button
              size="sm"
              variant={check.verdict === 'yes' ? 'primary' : 'secondary'}
              onClick={() => {
                openCapture(`${label} ${price / 100}${mode === 'msi' ? ` a ${months} msi` : ''}`);
                reset('Anota el gasto para que cuente.');
              }}
            >
              Lo compré
            </Button>
            <Button
              size="sm"
              variant={check.verdict === 'wait' ? 'primary' : 'secondary'}
              onClick={async () => {
                const wait = settings.saving?.wishWaitDays || 3;
                await saveDoc(
                  'wishes',
                  newWish({
                    id: newId(),
                    name: label,
                    priceCents: price,
                    today: todayISO(),
                    waitDays: wait,
                  }),
                );
                reset(
                  `Lo anoté en tu lista de deseos. En ${wait} días te pregunto si todavía lo quieres.`,
                );
              }}
            >
              Lo pienso unos días
            </Button>
            <Button
              size="sm"
              variant={check.verdict === 'no' ? 'primary' : 'secondary'}
              onClick={async () => {
                await saveDoc(
                  'wishes',
                  newWish({
                    id: newId(),
                    name: label,
                    priceCents: price,
                    today: todayISO(),
                    waitDays: 0,
                    impulse: true,
                  }),
                );
                reset(
                  `Bien: $${Math.round(price / 100).toLocaleString('es-MX')} que no utilizaste. Se suma a “Lo que no compré”.`,
                );
              }}
            >
              Mejor no
            </Button>
          </div>
        </section>
      )}

      <Tip>
        {withAccounts ? (
          <>
            Cuento con lo que tienes en tus cuentas menos lo que ya apartamos para tus pagos de aquí
            a tu próximo ingreso.
          </>
        ) : (
          <>
            Cuento con lo que te entra al mes menos lo que llevas utilizado. Si agregas tus cuentas,
            el cálculo es más exacto.
          </>
        )}{' '}
        {!work.income && (
          <>
            <Link to="/ingresos" className="font-semibold text-accent-700">
              Pon tus ingresos
            </Link>{' '}
            para ver cuántas horas de trabajo cuesta.
          </>
        )}
      </Tip>
    </div>
  );
}

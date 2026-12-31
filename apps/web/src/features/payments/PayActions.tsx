import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { Trash2 } from 'lucide-react';
import {
  addDays,
  newId,
  todayISO,
  FREQUENCIES,
  FREQUENCY_LABELS,
  RecurringSchema,
  type Recurring,
  type Transaction,
  type UpcomingItem,
} from '@fina/core';
import { commitWithUndo, defaultAccountId, deleteDoc, payRecurring, saveDoc } from '@/lib/actions';
import { payFinancing } from '@/lib/financing';
import { useData } from '@/stores/data';
import { Badge, Button, Input, Money, MoneyInput, Select, Sheet, Toggle } from '@/components/ui';
import { CategoryPicker } from '@/features/transactions/CategoryPicker';
import { PayMethodFields, RecurringExamples } from './PayMethodFields';

export function blankReminder(): Recurring {
  return RecurringSchema.parse({
    id: newId(),
    name: '',
    template: {
      kind: 'expense',
      amountCents: 0,
      accountId: defaultAccountId(),
      categoryId: 'utilities',
      description: '',
    },
    frequency: 'once',
    nextDate: addDays(todayISO(), 7),
    remindDaysBefore: 2,
    autoCreate: false,
    createdAt: new Date().toISOString(),
  });
}

/** El botón de cada pendiente ("Ya lo pagué", "Pagar"…) y las hojas que abre. */
export function usePayActions() {
  const recurring = useData((s) => s.data.recurring);
  const accounts = useData((s) => s.data.accounts);
  const [payCard, setPayCard] = useState<{ accountId: string; amountCents: number } | null>(null);
  const [payVariable, setPayVariable] = useState<Recurring | null>(null);
  const action = (u: UpcomingItem) => {
    if (u.type === 'recurring') {
      const r = recurring.find((x) => x.id === u.refId);
      if (!r || r.nextDate !== u.date) return null;
      if (r.autoCreate) return <span className="text-xs text-muted">se anota solo</span>;
      return (
        <Button
          size="sm"
          variant="soft"
          onClick={() => (r.variable ? setPayVariable(r) : void payRecurring(r))}
        >
          {u.direction === 'in' ? 'Ya me llegó' : 'Ya lo pagué'}
        </Button>
      );
    }
    if (u.type === 'card' && u.refId)
      return (
        <Button
          size="sm"
          variant="soft"
          onClick={() => setPayCard({ accountId: u.refId!, amountCents: u.amountCents })}
        >
          Pagar
        </Button>
      );
    if (u.type === 'financing' && u.refId)
      return (
        <Button size="sm" variant="soft" onClick={() => void payFinancing(u.refId!)}>
          Ya lo pagué
        </Button>
      );
    if (u.type === 'trip')
      return (
        <Link to={`/viajes/${u.refId}`} className="text-sm font-semibold text-accent-700">
          Apartar
        </Link>
      );
    if (u.type === 'tanda')
      return (
        <Link to="/tandas" className="text-sm font-semibold text-accent-700">
          Ver
        </Link>
      );
    if (u.type === 'loan')
      return (
        <Link to="/personas" className="text-sm font-semibold text-accent-700">
          Ver
        </Link>
      );
    return null;
  };

  return {
    action,
    sheets: (
      <>
        <VariablePaySheet value={payVariable} onClose={() => setPayVariable(null)} />
        <PayCardSheet value={payCard} accounts={accounts} onClose={() => setPayCard(null)} />
      </>
    ),
  };
}

/** Crear o cambiar un pendiente. */
export function ReminderSheet({
  value,
  onClose,
}: {
  value: Recurring | null;
  onClose: () => void;
}) {
  const [d, setD] = useState<Recurring | null>(value);
  const accounts = useData((s) => s.data.accounts);
  useEffect(() => {
    setD(value);
  }, [value]);
  const exists = useData((s) => !!value && s.data.recurring.some((r) => r.id === value.id));
  if (!d) return null;
  const t = d.template;
  const setT = (patch: Partial<Recurring['template']>) =>
    setD({ ...d, template: { ...t, ...patch } });
  return (
    <Sheet
      open={!!value}
      onClose={onClose}
      title={exists ? 'Cambiar pendiente' : 'Nuevo recordatorio de pago'}
      footer={
        <Button
          block
          disabled={!d.name.trim() || (!t.amountCents && !d.variable)}
          onClick={() => {
            void saveDoc(
              'recurring',
              { ...d, name: d.name.trim(), template: { ...t, description: d.name.trim() } },
              'Recordatorio guardado',
            );
            onClose();
          }}
        >
          Guardar
        </Button>
      }
    >
      <div className="space-y-4">
        {!d.name && !exists && <RecurringExamples onPick={(fn) => setD(fn(d))} />}
        <Input
          label="¿Qué hay que pagar?"
          value={d.name}
          onChange={(e) => setD({ ...d, name: e.target.value })}
          placeholder="Ej. Predial, tenencia, colegiatura"
          maxLength={60}
          autoFocus
        />
        <MoneyInput
          label={d.variable ? 'Monto aproximado' : 'Monto'}
          value={t.amountCents}
          onChange={(v) => setT({ amountCents: v })}
        />
        <Toggle
          checked={d.variable}
          onChange={(v) => setD({ ...d, variable: v })}
          label="El monto cambia (luz, agua, gas…)"
          description="Te muestro un aproximado con lo de las últimas veces y al pagarlo me dices cuánto fue."
        />
        <PayMethodFields value={d} onChange={(p) => setD({ ...d, ...p })} />
        <div className="grid grid-cols-2 gap-3">
          <Input
            label="Fecha límite"
            type="date"
            value={d.nextDate}
            onChange={(e) => setD({ ...d, nextDate: e.target.value || d.nextDate })}
          />
          <Select
            label="Se repite"
            value={d.frequency}
            onChange={(e) => setD({ ...d, frequency: e.target.value as Recurring['frequency'] })}
            options={FREQUENCIES.map((x) => ({ value: x, label: FREQUENCY_LABELS[x] }))}
          />
        </div>
        <Select
          label="Avisarme"
          value={String(d.remindDaysBefore)}
          onChange={(e) => setD({ ...d, remindDaysBefore: Number(e.target.value) })}
          options={[0, 1, 2, 3, 5, 7, 15].map((n) => ({
            value: String(n),
            label: n === 0 ? 'El mismo día' : `${n} ${n === 1 ? 'día' : 'días'} antes`,
          }))}
        />
        <Select
          label="Se paga con"
          value={t.accountId ?? ''}
          onChange={(e) => setT({ accountId: e.target.value || null })}
          options={[
            { value: '', label: 'Sin cuenta' },
            ...accounts.filter((a) => !a.archived).map((a) => ({ value: a.id, label: a.name })),
          ]}
        />
        <div>
          <p className="mb-1.5 text-sm font-medium text-ink">Categoría</p>
          <CategoryPicker value={t.categoryId} onChange={(c) => setT({ categoryId: c })} />
        </div>
        {d.frequency === 'once' && (
          <p className="text-xs text-muted">
            Cuando lo marques como pagado se registra el gasto y el recordatorio se cierra.
          </p>
        )}
        {exists && (
          <Button
            variant="ghost"
            onClick={() => {
              void deleteDoc('recurring', d.id, 'Pendiente borrado');
              onClose();
            }}
          >
            <Trash2 className="h-4 w-4" /> Borrar pendiente
          </Button>
        )}
      </div>
    </Sheet>
  );
}

function PayCardSheet({
  value,
  accounts,
  onClose,
}: {
  value: { accountId: string; amountCents: number } | null;
  accounts: ReturnType<typeof useData.getState>['data']['accounts'];
  onClose: () => void;
}) {
  const [amount, setAmount] = useState(0);
  const [from, setFrom] = useState('');
  const card = accounts.find((a) => a.id === value?.accountId);
  useEffect(() => {
    if (!value) return;
    setAmount(value.amountCents);
    setFrom(defaultAccountId('debit') ?? '');
  }, [value]);
  if (!value || !card) return null;
  return (
    <Sheet
      open
      onClose={onClose}
      title={`Pagar ${card.name}`}
      footer={
        <Button
          block
          disabled={!amount}
          onClick={async () => {
            const stamp = new Date().toISOString();
            const tx: Transaction = {
              id: newId(),
              kind: 'debt_payment',
              amountCents: amount,
              currency: 'MXN',
              amountMxnCents: amount,
              accountId: from || null,
              toAccountId: card.id,
              categoryId: null,
              tags: [],
              description: `Pago ${card.name}`,
              date: todayISO(),
              createdAt: stamp,
              updatedAt: stamp,
              source: 'app',
              status: 'cleared',
              reconciled: false,
              attachments: [],
            };
            const space = (card as { space?: 'personal' | 'household' }).space ?? 'personal';
            await commitWithUndo(
              [{ space, col: 'transactions', before: null, after: tx }],
              `Pago a ${card.name} registrado`,
            );
            onClose();
          }}
        >
          Registrar pago
        </Button>
      }
    >
      <div className="space-y-3">
        <MoneyInput label="Monto" value={amount} onChange={setAmount} />
        <p className="-mt-1 text-xs text-muted">
          Sugerido: el pago para no generar intereses (<Money cents={value.amountCents} />
          ).
        </p>
        <Select
          label="Sale de"
          value={from}
          onChange={(e) => setFrom(e.target.value)}
          options={[
            { value: '', label: 'Sin cuenta' },
            ...accounts
              .filter((a) => !a.archived && a.type !== 'credit')
              .map((a) => ({ value: a.id, label: a.name })),
          ]}
        />
        <Badge tone="accent">Solo se registra en Fina; el pago lo haces en tu banco.</Badge>
      </div>
    </Sheet>
  );
}

/** Servicio que cambia de monto: ¿cuánto llegó esta vez? */
function VariablePaySheet({ value, onClose }: { value: Recurring | null; onClose: () => void }) {
  const [amount, setAmount] = useState(0);
  // El monto estimado se pone antes de mostrar el campo: si llegara después, lo que
  // escribes rápido se pegaría al estimado ($460 + 615 = $460,615).
  const [shownFor, setShownFor] = useState<string | null>(null);
  if (value && value.id !== shownFor) {
    setShownFor(value.id);
    setAmount(value.template.amountCents);
  } else if (!value && shownFor) setShownFor(null);
  const last = value?.history.at(-1);
  return (
    <Sheet
      open={!!value}
      onClose={onClose}
      title={value ? `${value.template.kind === 'income' ? 'Cobrar' : 'Pagar'} ${value.name}` : ''}
      footer={
        <Button
          block
          disabled={!amount}
          onClick={() => {
            if (value) void payRecurring(value, todayISO(), amount);
            onClose();
          }}
        >
          Anotar pago
        </Button>
      }
    >
      <div className="space-y-3">
        <MoneyInput
          label={
            value?.template.kind === 'income'
              ? '¿Cuánto te llegó?'
              : value?.frequency === 'once'
                ? '¿Cuánto pagaste?'
                : '¿Cuánto llegó esta vez?'
          }
          value={amount}
          onChange={setAmount}
          autoFocus
        />
        {value && value.template.amountCents > 0 && (
          <p className="text-sm text-muted">
            Estimado:{' '}
            <Money cents={value.template.amountCents} className="font-semibold text-ink" />
            {last !== undefined && (
              <>
                {' '}
                · la vez pasada: <Money cents={last} />
              </>
            )}
            {last !== undefined && amount > last * 1.25 && (
              <span className="mt-1 block text-amber-700 dark:text-amber-300">
                Llegó más alto que la vez pasada. Revisa si hubo un cambio de tarifa o algo que se
                quedó prendido.
              </span>
            )}
          </p>
        )}
      </div>
    </Sheet>
  );
}

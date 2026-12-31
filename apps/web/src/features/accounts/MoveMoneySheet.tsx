import { useState } from 'react';
import { formatMoney, LIABILITY_TYPES } from '@fina/core';
import { Button, Input, MoneyInput, Select, Sheet } from '@/components/ui';
import { moveMoney } from '@/lib/actions';
import { useFinance, useToday } from '@/lib/finance';
import { useDocs } from '@/stores/data';

/** Mover dinero de una cuenta a otra (traspaso, retiro, pago de tarjeta). */
export function MoveMoneySheet({
  open,
  onClose,
  fromAccountId,
  toAccountId,
  amountCents = 0,
}: {
  open: boolean;
  onClose: () => void;
  fromAccountId?: string;
  /** Destino y monto ya puestos (por ejemplo, para apartar lo de una tarjeta). */
  toAccountId?: string;
  amountCents?: number;
}) {
  const accounts = useDocs('accounts').filter((a) => !a.archived);
  const f = useFinance();
  const today = useToday();
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [amount, setAmount] = useState(0);
  const [date, setDate] = useState(today);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [shownFor, setShownFor] = useState(false);
  // Se arma al abrir, antes de mostrar los campos.
  if (open && !shownFor) {
    setShownFor(true);
    const start =
      fromAccountId ??
      accounts.find((a) => a.type === 'debit' && a.id !== toAccountId)?.id ??
      accounts.find((a) => !LIABILITY_TYPES.has(a.type) && a.id !== toAccountId)?.id ??
      '';
    setFrom(start);
    setTo(
      toAccountId ??
        accounts.find((a) => a.id !== start && a.type === 'cash')?.id ??
        accounts.find((a) => a.id !== start)?.id ??
        '',
    );
    setAmount(amountCents);
    setDate(today);
    setNote('');
  } else if (!open && shownFor) setShownFor(false);

  const label = (id: string) => {
    const a = accounts.find((x) => x.id === id);
    if (!a) return '';
    const bal = f.balances[a.id] ?? 0;
    return LIABILITY_TYPES.has(a.type)
      ? `${a.name} (debes ${formatMoney(Math.max(0, -bal))})`
      : `${a.name} (${formatMoney(bal)})`;
  };
  const options = accounts.map((a) => ({ value: a.id, label: label(a.id) }));
  const toAcc = accounts.find((a) => a.id === to);
  const same = from && from === to;

  async function save() {
    setBusy(true);
    try {
      const tx = await moveMoney({
        fromAccountId: from,
        toAccountId: to,
        amountCents: amount,
        date,
        note,
      });
      if (tx) onClose();
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Mover dinero"
      footer={
        <Button
          block
          size="lg"
          disabled={!amount || !from || !to || !!same || busy}
          onClick={() => void save()}
        >
          {toAcc && LIABILITY_TYPES.has(toAcc.type) ? 'Anotar pago de tarjeta' : 'Mover'}
        </Button>
      }
    >
      <div className="space-y-3">
        <Select
          label="¿De dónde sale?"
          value={from}
          onChange={(e) => setFrom(e.target.value)}
          options={options}
        />
        <Select
          label="¿A dónde va?"
          value={to}
          onChange={(e) => setTo(e.target.value)}
          options={options}
          hint={same ? 'Elige otra cuenta: es la misma.' : undefined}
        />
        <MoneyInput label="¿Cuánto?" value={amount} onChange={setAmount} />
        <Input
          label="¿Cuándo?"
          type="date"
          value={date}
          max={today}
          onChange={(e) => setDate(e.target.value)}
        />
        <Input
          label="Nota (opcional)"
          value={note}
          maxLength={120}
          onChange={(e) => setNote(e.target.value)}
        />
        <p className="text-xs text-muted">
          No cuenta como gasto ni como ingreso: solo cambia en qué cuenta está tu dinero.
        </p>
      </div>
    </Sheet>
  );
}

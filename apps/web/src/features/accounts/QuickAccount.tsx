import { useState } from 'react';
import { Pencil } from 'lucide-react';
import { LIABILITY_TYPES, shownBalance, type Account } from '@fina/core';
import { Button, IconButton, Input, MoneyInput, Sheet } from '@/components/ui';
import { balanceAdjustmentTx, commitWithUndo } from '@/lib/actions';
import { useFinance } from '@/lib/finance';
import type { WithSpace } from '@/stores/data';
import { AccountForm } from './AccountForm';

/** Un lápiz para corregir nombre y saldo de una cuenta sin salir de la lista. */
export function QuickAccount({
  account,
  className,
}: {
  account: WithSpace<Account>;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [full, setFull] = useState(false);
  return (
    <>
      <IconButton
        label={`Cambiar ${account.name}`}
        onClick={() => setOpen(true)}
        className={className}
      >
        <Pencil className="h-4 w-4" />
      </IconButton>
      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title={account.name}
        focusFirstField={false}
      >
        {open && (
          <Body
            account={account}
            onDone={() => setOpen(false)}
            onFull={() => {
              setOpen(false);
              setFull(true);
            }}
          />
        )}
      </Sheet>
      {full && <AccountForm open account={account} onClose={() => setFull(false)} />}
    </>
  );
}

function Body({
  account,
  onDone,
  onFull,
}: {
  account: WithSpace<Account>;
  onDone: () => void;
  onFull: () => void;
}) {
  const balance = useFinance().balances[account.id] ?? 0;
  const owes = LIABILITY_TYPES.has(account.type);
  const [name, setName] = useState(account.name);
  const [amount, setAmount] = useState(() => shownBalance(account, balance));

  async function save() {
    const clean = name.trim();
    const tx = balanceAdjustmentTx(account, balance, amount);
    const renamed = clean && clean !== account.name;
    if (renamed || tx)
      await commitWithUndo(
        [
          ...(renamed
            ? [
                {
                  space: account.space,
                  col: 'accounts' as const,
                  before: account,
                  after: { ...account, name: clean },
                },
              ]
            : []),
          ...(tx
            ? [{ space: account.space, col: 'transactions' as const, before: null, after: tx }]
            : []),
        ],
        'Cuenta actualizada',
      );
    onDone();
  }

  return (
    <div className="space-y-4">
      <MoneyInput
        label={owes ? '¿Cuánto debes hoy?' : '¿Cuánto hay hoy?'}
        value={amount}
        onChange={setAmount}
        hint="Yo hago el ajuste; no cuenta como gasto ni ingreso."
      />
      <Input label="Nombre" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />
      <Button block onClick={() => void save()}>
        Guardar
      </Button>
      <Button block variant="ghost" onClick={onFull}>
        Cambiar banco, color, fechas o borrar
      </Button>
    </div>
  );
}

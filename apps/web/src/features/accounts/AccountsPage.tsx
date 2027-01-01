import { AccountIcon } from '@/components/icons';
import { useState } from 'react';
import { ArrowLeftRight, House, Plus } from 'lucide-react';
import { ACCOUNT_TYPE_LABELS, LIABILITY_TYPES, type Account } from '@fina/core';
import { useFinance } from '@/lib/finance';
import { useDocs } from '@/stores/data';
import {
  Button,
  Card,
  EmptyState,
  LinkButton,
  ListItem,
  Money,
  PageHeader,
  Stat,
} from '@/components/ui';
import { AccountForm } from './AccountForm';
import { QuickAccount } from './QuickAccount';
import { SpaceSwitcher } from '@/features/household/SpaceSwitcher';

const GROUPS: Array<{ label: string; types: Account['type'][] }> = [
  { label: 'Disponible', types: ['cash', 'debit', 'wallet', 'voucher'] },
  { label: 'Tarjetas y créditos', types: ['credit', 'loan'] },
  { label: 'Ahorro e inversión', types: ['savings', 'investment'] },
];

export default function AccountsPage() {
  const accounts = useDocs('accounts');
  const f = useFinance();
  const [open, setOpen] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  const active = accounts.filter((a) => showArchived || !a.archived);
  const savings = accounts
    .filter((a) => !a.archived && (a.type === 'savings' || a.type === 'investment'))
    .reduce((s, a) => s + (f.balances[a.id] ?? 0), 0);

  return (
    <div className="space-y-4">
      <PageHeader
        title="Cuentas"
        back
        actions={
          <div className="flex gap-2">
            <LinkButton size="sm" to="/bancos">
              <ArrowLeftRight className="h-4 w-4" aria-hidden />
              <span className="sr-only sm:not-sr-only">Por banco</span>
            </LinkButton>
            <Button size="sm" onClick={() => setOpen(true)}>
              <Plus className="h-4 w-4" /> Nueva
            </Button>
          </div>
        }
      />
      <SpaceSwitcher />
      <div className="grid grid-cols-3 gap-2">
        <Stat label="Disponible" value={<Money cents={f.available} />} />
        <Stat label="Debes en tarjetas" value={<Money cents={f.owed} />} />
        <Stat label="Ahorro" value={<Money cents={savings} />} />
      </div>
      {f.work.monthlyYieldCents > 0 && (
        <p className="rounded-2xl bg-emerald-50 p-3 text-sm text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-100">
          Tu dinero gana ~<Money cents={f.work.monthlyYieldCents} className="font-semibold" /> al
          mes (antes de impuestos) en tus cuentas con rendimiento.
        </p>
      )}
      {accounts.length === 0 ? (
        <EmptyState
          emoji="🏦"
          title="Agrega tu primera cuenta"
          text="Efectivo, débito, tarjetas, Mercado Pago, vales… Nunca te pedimos contraseñas: solo el nombre y el saldo."
          action={<Button onClick={() => setOpen(true)}>Agregar cuenta</Button>}
        />
      ) : (
        GROUPS.map((g) => {
          const list = active.filter((a) => g.types.includes(a.type));
          if (!list.length) return null;
          const total = list.reduce((s, a) => s + (f.balances[a.id] ?? 0), 0);
          return (
            <Card key={g.label} className="p-2">
              <div className="flex items-center justify-between px-2 pt-1 pb-2">
                <h2 className="font-semibold text-ink">{g.label}</h2>
                <Money cents={total} className="text-sm font-semibold text-muted" />
              </div>
              {list.map((a) => {
                const bal = f.balances[a.id] ?? 0;
                return (
                  <div key={a.id} className="flex items-center">
                    <ListItem
                      className="min-w-0 flex-1"
                      to={`/cuentas/${a.id}`}
                      icon={<AccountIcon account={a} />}
                      title={
                        <>
                          {a.name}{' '}
                          {a.archived && <span className="text-xs text-muted">(archivada)</span>}{' '}
                          {a.space === 'household' && (
                            <House
                              className="inline h-3.5 w-3.5 text-muted"
                              aria-label="Compartida"
                            />
                          )}
                        </>
                      }
                      subtitle={`${
                        a.card?.last4
                          ? `${ACCOUNT_TYPE_LABELS[a.type]} •${a.card.last4}`
                          : ACCOUNT_TYPE_LABELS[a.type]
                      }${a.yieldRate ? ` · gana ${Math.round(a.yieldRate * 1000) / 10} % anual` : ''}`}
                      right={
                        LIABILITY_TYPES.has(a.type) ? (
                          <div>
                            <Money cents={Math.max(0, -bal)} className="font-semibold text-ink" />
                            <div className="text-xs text-muted">debes</div>
                          </div>
                        ) : (
                          <Money cents={bal} className="font-semibold text-ink" />
                        )
                      }
                    />
                    <QuickAccount account={a} className="shrink-0" />
                  </div>
                );
              })}
            </Card>
          );
        })
      )}
      {accounts.some((a) => a.archived) && (
        <button
          type="button"
          className="w-full text-center text-sm text-muted"
          onClick={() => setShowArchived((v) => !v)}
        >
          {showArchived ? 'Ocultar archivadas' : 'Ver cuentas archivadas'}
        </button>
      )}
      <AccountForm open={open} onClose={() => setOpen(false)} />
    </div>
  );
}

import { useMemo, useState } from 'react';
import { formatRelativeDay, normalizeText } from '@fina/core';
import {
  Button,
  Card,
  EmptyState,
  LinkButton,
  Money,
  PageHeader,
  ProgressBar,
} from '@/components/ui';
import { saveTransaction } from '@/lib/actions';
import { useToday } from '@/lib/finance';
import { useData } from '@/stores/data';
import { useUI } from '@/stores/ui';
import { CategoryPicker } from './CategoryPicker';

/** Completa uno por uno los movimientos a los que les falta la categoría. */
export default function CompletePage() {
  const txs = useData((s) => s.data.transactions);
  const accounts = useData((s) => s.data.accounts);
  const today = useToday();
  const [skipped, setSkipped] = useState<string[]>([]);
  const [done, setDone] = useState(0);
  const [saving, setSaving] = useState(false);
  const pending = useMemo(
    () =>
      txs
        .filter(
          (t) =>
            (t.status === 'review' || t.categoryId === 'review') &&
            (t.kind === 'expense' || t.kind === 'income'),
        )
        .sort((a, b) => b.date.localeCompare(a.date)),
    [txs],
  );
  const queue = pending.filter((t) => !skipped.includes(t.id));
  const tx = queue[0];
  const same = tx
    ? queue.filter(
        (t) => t.kind === tx.kind && normalizeText(t.description) === normalizeText(tx.description),
      )
    : [];

  async function pick(categoryId: string) {
    if (!tx || saving) return;
    setSaving(true);
    try {
      // Los que se llaman igual van juntos; la regla se aprende una sola vez.
      for (const [i, t] of same.entries())
        await saveTransaction({ ...t, categoryId, status: 'cleared' }, { learn: i === 0 });
      setDone((n) => n + same.length);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="Completar lo que falta"
        subtitle="Toca de qué fue cada uno. Fina aprende para la próxima."
        back
      />
      {!tx ? (
        <EmptyState
          emoji="i:check"
          title={skipped.length ? 'Dejaste algunos para después' : 'No falta nada'}
          text={
            skipped.length
              ? `Quedan ${skipped.length} sin categoría.`
              : 'Todos tus movimientos tienen categoría.'
          }
          action={
            skipped.length ? (
              <Button onClick={() => setSkipped([])}>Verlos otra vez</Button>
            ) : (
              <LinkButton to="/movimientos">Ver movimientos</LinkButton>
            )
          }
        />
      ) : (
        <>
          <div>
            <p className="mb-1 text-sm text-muted" aria-live="polite">
              {queue.length === 1 ? 'Falta 1' : `Faltan ${queue.length}`}
            </p>
            <ProgressBar value={(done / (done + queue.length)) * 100} />
          </div>
          <Card className="space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-lg font-semibold break-words text-ink">{tx.description}</p>
                <p className="text-sm text-muted">
                  {[
                    formatRelativeDay(tx.date, today),
                    accounts.find((a) => a.id === tx.accountId)?.name,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
                {same.length > 1 && (
                  <p className="text-sm text-muted">Hay {same.length} iguales: van todos juntos.</p>
                )}
              </div>
              <Money cents={tx.amountMxnCents} className="text-xl font-bold text-ink" />
            </div>
            <CategoryPicker
              key={tx.id}
              value={null}
              type={tx.kind === 'income' ? 'income' : 'expense'}
              onChange={(c) => void pick(c)}
            />
            <div className="grid grid-cols-2 gap-2">
              <Button variant="secondary" onClick={() => useUI.getState().editTx(tx.id)}>
                Editar todo
              </Button>
              <Button variant="ghost" onClick={() => setSkipped((s) => [...s, tx.id])}>
                Después
              </Button>
            </div>
          </Card>
        </>
      )}
    </div>
  );
}

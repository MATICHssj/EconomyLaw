import { todayISO, type Wish } from '@fina/core';
import { clean, commitWithUndo, find } from '@/lib/actions';
import { useUI } from '@/stores/ui';

/** Lo compraste o decidiste no comprarlo. Si lo compraste, se abre "anotar" con el gasto listo. */
export async function decideWish(wish: Wish, status: 'bought' | 'skipped' | 'waiting') {
  const prev = find('wishes', wish.id);
  if (!prev) return;
  const before = clean(prev);
  const after: Wish = {
    ...before,
    status,
    decidedOn: status === 'waiting' ? undefined : todayISO(),
  };
  const pesos = `$${Math.round(wish.priceCents / 100).toLocaleString('es-MX')}`;
  await commitWithUndo(
    [{ space: prev.space, col: 'wishes', before, after }],
    status === 'skipped'
      ? `Bien: ${pesos} que no utilizaste.`
      : status === 'bought'
        ? 'Listo. Anota el gasto para que cuente.'
        : 'Lo regresaste a tu lista.',
  );
  if (status === 'bought')
    useUI.getState().openCapture(`${wish.name} ${Math.round(wish.priceCents) / 100}`);
}

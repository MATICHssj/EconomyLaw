import { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, House, Pencil, Trash2 } from 'lucide-react';
import { formatShortDate, type Transaction } from '@fina/core';
import { deleteTransaction, saveTransaction, setCategoryMany } from '@/lib/actions';
import { useCategoryMap } from '@/lib/finance';
import { useData, type WithSpace } from '@/stores/data';
import { useUI } from '@/stores/ui';
import { Badge, Button, Card, IconButton, Money, cx } from '@/components/ui';

type Tx = WithSpace<Transaction>;
type SortKey = 'date' | 'description' | 'category' | 'account' | 'amount';

const IN_KINDS = new Set(['income', 'loan_received', 'loan_collected']);
const NEUTRAL = new Set(['transfer', 'debt_payment', 'investment']);
const hasCategory = (t: Transaction) => t.kind === 'expense' || t.kind === 'income';
const selectCls =
  'w-full cursor-pointer truncate rounded-lg border border-transparent bg-transparent px-2 py-1.5 text-ink hover:border-line hover:bg-surface focus:border-accent-500 focus:outline-none';

/** Movimientos en computadora: tabla que se ordena, se corrige ahí mismo y se cambia por bloques. */
export function TransactionsTable({ items, limit }: { items: Tx[]; limit: number }) {
  const cats = useCategoryMap();
  const categories = useData((s) => s.data.categories);
  const accounts = useData((s) => s.data.accounts);
  const editTx = useUI((s) => s.editTx);
  const [sort, setSort] = useState<{ key: SortKey; up: boolean }>({ key: 'date', up: false });
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());
  const accountName = useMemo(() => new Map(accounts.map((a) => [a.id, a.name])), [accounts]);

  const rows = useMemo(() => {
    if (sort.key === 'date' && !sort.up) return items.slice(0, limit);
    const text = (t: Tx) =>
      sort.key === 'description'
        ? t.description
        : sort.key === 'category'
          ? (cats.get(t.categoryId ?? '')?.name ?? '')
          : (accountName.get(t.accountId ?? '') ?? '');
    const list = [...items].sort((a, b) => {
      const d =
        sort.key === 'date'
          ? a.date.localeCompare(b.date)
          : sort.key === 'amount'
            ? a.amountMxnCents - b.amountMxnCents
            : text(a).localeCompare(text(b), 'es');
      return sort.up ? d : -d;
    });
    return list.slice(0, limit);
  }, [items, limit, sort, cats, accountName]);

  // Solo cuenta lo que sigue a la vista: al filtrar no se cambia algo que no ves.
  const chosen = rows.filter((t) => picked.has(t.id));
  const pickable = rows.filter(hasCategory);
  const all = pickable.length > 0 && pickable.every((t) => picked.has(t.id));
  const kind = chosen[0]?.kind;
  const sameKind = chosen.every((t) => t.kind === kind);

  const options = (type: 'expense' | 'income', current?: string | null) =>
    categories
      .filter((c) => c.id === current || (!c.archived && c.type === type))
      .map((c) => (
        <option key={c.id} value={c.id}>
          {c.name}
        </option>
      ));

  const head = (key: SortKey, label: string, className?: string) => (
    <th
      scope="col"
      aria-sort={sort.key === key ? (sort.up ? 'ascending' : 'descending') : 'none'}
      className={cx('px-2 py-2 font-medium', className)}
    >
      <button
        type="button"
        onClick={() =>
          setSort((s) => ({
            key,
            up: s.key === key ? !s.up : key !== 'date' && key !== 'amount',
          }))
        }
        className="inline-flex items-center gap-1 hover:text-ink"
      >
        {label}
        {sort.key === key &&
          (sort.up ? (
            <ArrowUp className="h-3.5 w-3.5" aria-hidden />
          ) : (
            <ArrowDown className="h-3.5 w-3.5" aria-hidden />
          ))}
      </button>
    </th>
  );

  return (
    <Card className="p-2">
      {chosen.length > 0 && (
        <div className="mb-2 flex flex-wrap items-center gap-3 rounded-xl bg-accent-50 px-3 py-2 text-sm text-ink dark:bg-accent-950/40">
          <b>
            {chosen.length} {chosen.length === 1 ? 'elegido' : 'elegidos'}
          </b>
          <Money cents={chosen.reduce((s, t) => s + t.amountMxnCents, 0)} />
          {sameKind ? (
            <select
              aria-label="Cambiar la categoría de los elegidos"
              value=""
              onChange={(e) => {
                void setCategoryMany(
                  chosen.map((t) => t.id),
                  e.target.value,
                );
                setPicked(new Set());
              }}
              className="rounded-lg border border-line bg-surface px-2 py-1.5"
            >
              <option value="" disabled>
                Cambiar categoría a…
              </option>
              {options(kind === 'income' ? 'income' : 'expense')}
            </select>
          ) : (
            <span className="text-muted">Elige solo gastos o solo ingresos para cambiarlos.</span>
          )}
          <Button size="sm" variant="ghost" onClick={() => setPicked(new Set())}>
            Quitar selección
          </Button>
        </div>
      )}
      <table className="w-full table-fixed text-sm">
        <caption className="sr-only">Movimientos</caption>
        <thead className="text-left text-muted">
          <tr>
            <th scope="col" className="w-10 px-2">
              <input
                type="checkbox"
                aria-label="Elegir todos"
                checked={all}
                onChange={() => setPicked(all ? new Set() : new Set(pickable.map((t) => t.id)))}
              />
            </th>
            {head('date', 'Fecha', 'w-28')}
            {head('description', 'Descripción')}
            {head('category', 'Categoría', 'w-48')}
            {head('account', 'Cuenta', 'w-48')}
            {head('amount', 'Monto', 'w-32 text-right')}
            <th scope="col" className="w-24">
              <span className="sr-only">Acciones</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((t) => {
            const neutral = NEUTRAL.has(t.kind);
            return (
              <tr
                key={t.id}
                className={cx(
                  'border-t border-line hover:bg-surface-2',
                  picked.has(t.id) && 'bg-accent-50/60 dark:bg-accent-950/30',
                )}
              >
                <td className="px-2">
                  {hasCategory(t) && (
                    <input
                      type="checkbox"
                      aria-label={`Elegir ${t.description}`}
                      checked={picked.has(t.id)}
                      onChange={() => {
                        const next = new Set(picked);
                        if (!next.delete(t.id)) next.add(t.id);
                        setPicked(next);
                      }}
                    />
                  )}
                </td>
                <td className="px-2 whitespace-nowrap text-muted">
                  {formatShortDate(t.date)} {t.date.slice(2, 4)}
                </td>
                <td className="px-2">
                  <button
                    type="button"
                    onClick={() => editTx(t.id)}
                    className="flex w-full items-center gap-1.5 text-left font-medium text-ink hover:text-accent-600"
                  >
                    <span className="truncate">{t.description}</span>
                    {t.status === 'review' && <Badge tone="warn">Revisar</Badge>}
                    {t.installmentPlanId && <Badge>MSI</Badge>}
                    {t.space === 'household' && (
                      <House
                        className="h-3.5 w-3.5 shrink-0 text-muted"
                        aria-label="Compartido en el hogar"
                      />
                    )}
                  </button>
                </td>
                <td>
                  {hasCategory(t) ? (
                    <select
                      aria-label={`Categoría de ${t.description}`}
                      value={t.categoryId ?? ''}
                      onChange={(e) => void saveTransaction({ ...t, categoryId: e.target.value })}
                      className={selectCls}
                    >
                      {!cats.has(t.categoryId ?? '') && (
                        <option value={t.categoryId ?? ''}>Sin categoría</option>
                      )}
                      {options(t.kind === 'income' ? 'income' : 'expense', t.categoryId)}
                    </select>
                  ) : (
                    <span className="px-2 text-muted">—</span>
                  )}
                </td>
                <td className="truncate">
                  {hasCategory(t) && !t.installmentPlanId ? (
                    <select
                      aria-label={`Cuenta de ${t.description}`}
                      value={t.accountId ?? ''}
                      onChange={(e) => void saveTransaction({ ...t, accountId: e.target.value })}
                      className={selectCls}
                    >
                      {!accountName.has(t.accountId ?? '') && (
                        <option value={t.accountId ?? ''}>Sin cuenta</option>
                      )}
                      {accounts
                        .filter((a) => !a.archived || a.id === t.accountId)
                        .map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.name}
                          </option>
                        ))}
                    </select>
                  ) : (
                    <span className="px-2 text-muted">
                      {accountName.get(t.accountId ?? '') ?? '—'}
                      {t.toAccountId && ` → ${accountName.get(t.toAccountId) ?? '—'}`}
                    </span>
                  )}
                </td>
                <td className="px-2 text-right">
                  <Money
                    cents={t.amountCents}
                    currency={t.currency}
                    kind={IN_KINDS.has(t.kind) ? 'income' : neutral ? 'neutral' : 'expense'}
                    className="font-semibold"
                  />
                  {t.myShareCents !== undefined && (
                    <div className="text-xs text-muted">
                      tu parte <Money cents={t.myShareCents} />
                    </div>
                  )}
                </td>
                <td className="text-right whitespace-nowrap">
                  <IconButton label={`Editar ${t.description}`} onClick={() => editTx(t.id)}>
                    <Pencil className="h-4 w-4" />
                  </IconButton>
                  <IconButton
                    label={`Borrar ${t.description}`}
                    onClick={() => void deleteTransaction(t.id)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </IconButton>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </Card>
  );
}

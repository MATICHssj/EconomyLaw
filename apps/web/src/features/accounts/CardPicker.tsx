import { useState } from 'react';
import { ChevronRight, Plus, Search } from 'lucide-react';
import {
  ACCOUNT_TYPE_LABELS,
  INSTITUTION_MAP,
  normalizeText,
  searchCards,
  type Account,
  type AccountType,
  type CardOption,
} from '@fina/core';
import { Button, Segmented } from '@/components/ui';

type Tab = 'credit' | 'debit' | 'other';
const TYPES: Record<Tab, AccountType[]> = {
  credit: ['credit'],
  debit: ['debit'],
  other: ['wallet', 'voucher', 'investment', 'cash', 'savings'],
};
/** Lo que no es de un banco en particular. */
const PLAIN: CardOption[] = [
  { id: 'cash', name: 'Efectivo', institution: 'cash', type: 'cash', keywords: 'efectivo dinero' },
  { id: 'savings', name: 'Mi ahorro', institution: '', type: 'savings', keywords: 'ahorro' },
  {
    id: 'held',
    name: 'Lo tiene mi pareja',
    institution: '',
    type: 'cash',
    keywords: 'pareja mama papa hermano alguien otra persona me guarda lo tiene dinero mio',
  },
];

const tabOf = (t: AccountType): Tab =>
  t === 'credit' ? 'credit' : t === 'debit' ? 'debit' : 'other';

/** Tarjetita con el color del banco. */
export function CardSwatch({ institution }: { institution: string | undefined }) {
  return (
    <span
      aria-hidden
      className="h-6 w-9 shrink-0 rounded-md border border-black/10"
      style={{ background: (institution && INSTITUTION_MAP[institution]?.color) || '#64748b' }}
    />
  );
}

/** Lista con buscador para agregar una tarjeta o cuenta, de crédito o de débito. */
export function CardPicker({
  type,
  onPick,
  onManual,
}: {
  type: Account['type'];
  onPick: (c: CardOption) => void;
  onManual: (name: string, type: AccountType) => void;
}) {
  const [tab, setTab] = useState<Tab>(tabOf(type));
  const [q, setQ] = useState('');
  const [all, setAll] = useState(false);
  const text = q.trim();
  const words = normalizeText(text);
  const plain = PLAIN.filter((c) =>
    words ? normalizeText(`${c.name} ${c.keywords}`).includes(words) : tab === 'other',
  );
  const inTab = [...plain, ...searchCards(text, TYPES[tab])];
  // Al buscar también se ve lo que hay en las otras pestañas ("nu" es crédito y débito).
  const rest = text ? searchCards(text).filter((c) => !TYPES[tab].includes(c.type)) : [];
  const list = [...inTab, ...rest];
  // Sin buscar: una por banco, para que no salgan 10 del mismo antes que las demás.
  const shown =
    all || text
      ? list
      : list.filter(
          (c, i) => !c.institution || list.findIndex((x) => x.institution === c.institution) === i,
        );
  return (
    <div className="space-y-3">
      <Segmented<Tab>
        label="Tipo de tarjeta"
        value={tab}
        onChange={(t) => {
          setTab(t);
          setAll(false);
        }}
        options={[
          { value: 'credit', label: 'Crédito' },
          { value: 'debit', label: 'Débito' },
          { value: 'other', label: 'Otras' },
        ]}
      />
      <label className="flex items-center gap-2 rounded-xl border border-line bg-surface px-3 focus-within:border-accent-500">
        <Search className="h-5 w-5 shrink-0 text-muted" aria-hidden />
        <input
          type="search"
          aria-label="Buscar tarjeta o banco"
          placeholder="Ej. BBVA Azul, Costco, Nu"
          value={q}
          maxLength={60}
          onChange={(e) => setQ(e.target.value)}
          className="min-w-0 flex-1 bg-transparent py-3 text-base text-ink outline-none focus-visible:outline-none focus-visible:ring-0 placeholder:text-muted"
        />
      </label>
      <ul
        aria-label="Tarjetas"
        className="h-72 divide-y divide-line overflow-y-auto rounded-xl border border-line"
      >
        {shown.map((c) => (
          <li key={c.id}>
            <button
              type="button"
              onClick={() => onPick(c)}
              className="flex min-h-12 w-full items-center gap-3 px-3 py-2 text-left hover:bg-surface-2"
            >
              <CardSwatch institution={c.institution} />
              <span className="min-w-0 flex-1">
                <span className="block font-medium text-ink">{c.name}</span>
                <span className="block text-xs text-muted">
                  {c.id === 'held'
                    ? 'Dinero tuyo que te guarda alguien; cambia el nombre'
                    : ACCOUNT_TYPE_LABELS[c.type]}
                </span>
              </span>
              <ChevronRight className="h-4 w-4 shrink-0 text-muted" aria-hidden />
            </button>
          </li>
        ))}
        {shown.length < list.length && (
          <li>
            <button
              type="button"
              onClick={() => setAll(true)}
              className="min-h-12 w-full px-3 py-2 text-sm font-semibold text-accent-700"
            >
              Ver las {list.length}, con cada tarjeta por nombre
            </button>
          </li>
        )}
        {list.length === 0 && (
          <li className="px-3 py-3 text-sm text-muted">
            No la tengo en la lista, pero la puedes agregar con ese nombre.
          </li>
        )}
      </ul>
      <Button
        block
        variant="secondary"
        onClick={() => onManual(text, tab === 'other' ? 'wallet' : tab)}
      >
        <Plus className="h-4 w-4" aria-hidden />
        {text ? `Agregar “${text}”` : 'No está en la lista: escribirla'}
      </Button>
    </div>
  );
}

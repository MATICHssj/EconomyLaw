import { useEffect, useMemo, useState } from 'react';
import { Send } from 'lucide-react';
import { addDays, todayISO, tripStatus, type TxKind, isCardCharge } from '@fina/core';
import { findMerchant, guessCategory, type ParsedEntry } from '@fina/parser';
import { commitEntries, defaultAccountId } from '@/lib/actions';
import { useData } from '@/stores/data';
import { Button, Chip, Input, MoneyInput, Segmented, Select } from '@/components/ui';
import { CategoryPicker } from '@/features/transactions/CategoryPicker';
import { PotSelect } from '@/features/cardpots/PotSelect';
import { WhoFields } from '@/features/household/WhoFields';
import { defaultWhose, usePartner, type Whose } from '@/features/household/usePartner';

/**
 * Anotar con formulario (como "Editar"): monto, de qué fue, categoría, fecha,
 * cuenta, viaje y, en pareja, de quién es y quién pagó.
 */
export function CaptureForm({
  tripId: initialTrip,
  onSaved,
}: {
  tripId: string | null;
  onSaved: () => void;
}) {
  const accounts = useData((s) => s.data.accounts);
  const trips = useData((s) => s.data.trips);
  const { household, uid, partner } = usePartner();
  const today = todayISO();
  const [kind, setKind] = useState<Extract<TxKind, 'expense' | 'income'>>('expense');
  const [amount, setAmount] = useState(0);
  const [what, setWhat] = useState('');
  const [category, setCategory] = useState<string | null>(null);
  const [touchedCategory, setTouchedCategory] = useState(false);
  const [date, setDate] = useState(today);
  const [accountId, setAccountId] = useState(() => defaultAccountId() ?? '');
  const visibleTrips = trips.filter((t) => !t.archived && tripStatus(t, today) !== 'done');
  const activeTrip = visibleTrips.find((t) => tripStatus(t, today) === 'active');
  const [tripId, setTripId] = useState(initialTrip ?? activeTrip?.id ?? '');
  const trip = trips.find((t) => t.id === tripId);
  const spaceFilter = useData((s) => s.spaceFilter);
  const [whose, setWhose] = useState<Whose>(() =>
    defaultWhose({
      household,
      spaceFilter,
      sharedTrip: trip?.space === 'household',
      date: today,
    }),
  );
  const [paidByPartner, setPaidByPartner] = useState(false);
  const [potId, setPotId] = useState<string | undefined>();
  const onCard = isCardCharge({ kind, accountId }, accounts);
  const [saving, setSaving] = useState(false);

  // Si el viaje elegido es compartido, por defecto el gasto es de los dos.
  useEffect(() => {
    if (household && trip?.space === 'household') setWhose('both');
  }, [household, trip?.space]);

  // Mientras escribes "de qué fue", te propongo la categoría (si no la elegiste tú).
  const suggested = useMemo(() => (what.trim() ? guessCategory(what, kind) : null), [what, kind]);
  useEffect(() => {
    if (!touchedCategory) setCategory(suggested?.categoryId ?? null);
  }, [suggested, touchedCategory]);

  async function save() {
    if (!amount) return;
    setSaving(true);
    const description = what.trim() || (kind === 'income' ? 'Ingreso' : 'Gasto');
    const entry: ParsedEntry = {
      kind,
      amountCents: amount,
      currency: 'MXN',
      amountMxnCents: amount,
      fxRate: 1,
      description: description.charAt(0).toUpperCase() + description.slice(1),
      merchant: findMerchant(what)?.name,
      categoryId: category ?? undefined,
      date,
      tags: [],
      confidence: 1,
      rawText: `${what} ${amount / 100}`.trim().slice(0, 500),
    };
    const shared = household && whose !== 'mine';
    await commitEntries([entry], {
      space: shared ? 'household' : 'personal',
      accountId: accountId || null,
      categoryId: category ?? (kind === 'expense' ? 'review' : 'other_income'),
      date,
      tripId: kind === 'expense' && tripId ? tripId : undefined,
      cardPotId: onCard ? potId : undefined,
      sharedFor: shared && whose === 'partner' ? partner?.uid : undefined,
      paidBy: shared && paidByPartner ? partner?.uid : (uid ?? undefined),
    });
    setSaving(false);
    onSaved();
  }

  const dateChips = [
    { label: 'Hoy', value: today },
    { label: 'Ayer', value: addDays(today, -1) },
    { label: 'Antier', value: addDays(today, -2) },
  ];

  return (
    <div className="space-y-4">
      <Segmented
        value={kind}
        onChange={(k) => {
          setKind(k);
          setTouchedCategory(false);
        }}
        options={[
          { value: 'expense', label: 'Gasto' },
          { value: 'income', label: 'Ingreso' },
        ]}
      />
      <MoneyInput label="¿Cuánto?" value={amount} onChange={setAmount} autoFocus />
      <Input
        label={kind === 'expense' ? '¿En qué fue?' : '¿De qué fue?'}
        value={what}
        onChange={(e) => setWhat(e.target.value)}
        placeholder={kind === 'expense' ? 'Ej. Tacos con la familia' : 'Ej. Quincena'}
        maxLength={120}
      />
      <div>
        <p className="mb-1.5 text-sm font-medium text-ink">Categoría</p>
        <CategoryPicker
          value={category}
          type={kind}
          onChange={(c) => {
            setCategory(c);
            setTouchedCategory(true);
          }}
        />
      </div>
      <div>
        <p className="mb-1.5 text-sm font-medium text-ink">¿Cuándo?</p>
        <div className="flex flex-wrap items-center gap-2">
          {dateChips.map((d) => (
            <Chip key={d.label} active={date === d.value} onClick={() => setDate(d.value)}>
              {d.label}
            </Chip>
          ))}
          <input
            type="date"
            aria-label="Otra fecha"
            value={date}
            max={addDays(today, 365)}
            onChange={(e) => e.target.value && setDate(e.target.value)}
            className="h-9 rounded-full border border-line bg-surface px-3 text-sm text-ink"
          />
        </div>
      </div>
      {accounts.length > 0 && (
        <Select
          label={kind === 'expense' ? '¿Con qué pagaste?' : '¿A dónde entró?'}
          value={accountId}
          onChange={(e) => setAccountId(e.target.value)}
          options={[
            { value: '', label: 'Sin cuenta' },
            ...accounts.filter((a) => !a.archived).map((a) => ({ value: a.id, label: a.name })),
          ]}
        />
      )}
      {onCard && <PotSelect value={potId} onChange={setPotId} />}
      {kind === 'expense' && visibleTrips.length > 0 && (
        <Select
          label="Viaje"
          value={tripId}
          onChange={(e) => setTripId(e.target.value)}
          options={[
            { value: '', label: 'No es de un viaje' },
            ...visibleTrips.map((t) => ({ value: t.id, label: t.name })),
          ]}
        />
      )}
      {kind === 'expense' && (
        <WhoFields
          whose={whose}
          onWhose={setWhose}
          paidByPartner={paidByPartner}
          onPaidByPartner={setPaidByPartner}
        />
      )}
      {/* -bottom-4 compensa el pb-4 de la hoja: el botón queda pegado al borde sin que se asome nada debajo. */}
      <div className="sticky -bottom-4 -mx-5 border-t border-line bg-surface px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <Button block size="lg" disabled={!amount || saving} onClick={() => void save()}>
          <Send className="h-5 w-5" /> Guardar
        </Button>
      </div>
    </div>
  );
}

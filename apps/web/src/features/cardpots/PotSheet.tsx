import { useEffect, useMemo, useState } from 'react';
import { Plus, X } from 'lucide-react';
import { isCardCharge, newId, type CardPot, type CardPotMember, type Trip } from '@fina/core';
import {
  Button,
  Chip,
  IconButton,
  Input,
  Money,
  MoneyInput,
  Segmented,
  Select,
  Sheet,
} from '@/components/ui';
import { newMember, savePot } from '@/lib/cardpots';
import { usePartner } from '@/features/household/usePartner';
import { useData } from '@/stores/data';

/** Crear o editar una parte: de una persona o un proyecto entre varios. */
export function PotSheet({
  open,
  pot,
  trip,
  onClose,
}: {
  open: boolean;
  pot?: CardPot | null;
  /** Crear a partir de un viaje: se llevan las compras del viaje hechas con tarjeta. */
  trip?: Trip | null;
  onClose: () => void;
}) {
  const accounts = useData((s) => s.data.accounts);
  const txs = useData((s) => s.data.transactions);
  const trips = useData((s) => s.data.trips);
  const pots = useData((s) => s.data.cardPots);
  const myName = useData((s) => s.profile?.name) || 'Yo';
  const { partner } = usePartner();
  const cards = accounts.filter((a) => a.type === 'credit' && !a.archived);

  const blank = (): CardPot => ({
    id: newId(),
    name: trip?.name ?? '',
    kind: trip ? 'project' : 'person',
    accountId: cards.length === 1 ? cards[0]!.id : null,
    openingCents: 0,
    members: trip ? projectMembers() : [],
    tripId: trip?.id,
    archived: false,
    createdAt: new Date().toISOString(),
  });
  const projectMembers = (): CardPotMember[] => [
    newMember(myName, { isMe: true }),
    ...(partner ? [newMember(partner.name, { uid: partner.uid })] : []),
  ];
  const [d, setD] = useState<CardPot>(blank);
  const [extra, setExtra] = useState('');
  const [withTrip, setWithTrip] = useState(true);
  useEffect(() => {
    if (!open) return;
    setD(pot ? { ...pot } : blank());
    setExtra('');
    setWithTrip(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, pot, trip]);

  const known = useMemo(() => {
    const names = new Map<string, CardPotMember>();
    if (partner)
      names.set(partner.name.toLowerCase(), newMember(partner.name, { uid: partner.uid }));
    for (const p of pots)
      for (const m of p.members)
        if (!m.isMe && !names.has(m.name.toLowerCase()))
          names.set(m.name.toLowerCase(), newMember(m.name, { uid: m.uid }));
    return [...names.values()];
  }, [pots, partner]);
  const missing = known.filter(
    (k) => !d.members.some((m) => m.name.toLowerCase() === k.name.toLowerCase()),
  );

  const tripCharges = useMemo(
    () =>
      d.tripId && d.tripId !== pot?.tripId
        ? txs.filter((t) => t.tripId === d.tripId && !t.cardPotId && isCardCharge(t, accounts))
        : [],
    [d.tripId, pot?.tripId, txs, accounts],
  );
  const person = d.kind === 'person';
  const setMember = (id: string, patch: Partial<CardPotMember>) =>
    setD((x) => ({ ...x, members: x.members.map((m) => (m.id === id ? { ...m, ...patch } : m)) }));
  const addPerson = (m: CardPotMember) =>
    setD((x) =>
      x.members.length < 10 ? { ...x, members: [...x.members, { ...m, id: newId() }] } : x,
    );
  const total = d.members.reduce((s, m) => s + m.weight, 0);
  const valid =
    !!d.name.trim() && d.members.length > 0 && d.members.every((m) => m.name.trim()) && total > 0;

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={pot ? 'Editar' : '¿De quién o de qué es?'}
      footer={
        <Button
          block
          disabled={!valid}
          onClick={async () => {
            await savePot(
              {
                ...d,
                name: d.name.trim(),
                members: d.members.map((m) => ({ ...m, name: m.name.trim() })),
              },
              withTrip ? tripCharges.map((t) => t.id) : [],
            );
            onClose();
          }}
        >
          Guardar
        </Button>
      }
    >
      <div className="space-y-4">
        {!pot && !trip && (
          <Segmented
            label="Tipo"
            value={d.kind}
            onChange={(kind) =>
              setD((x) => ({
                ...x,
                kind,
                members: kind === 'project' ? projectMembers() : [],
                tripId: kind === 'project' ? x.tripId : undefined,
              }))
            }
            options={[
              { value: 'person', label: 'Una persona' },
              { value: 'project', label: 'Algo entre varios' },
            ]}
          />
        )}
        {person ? (
          <>
            <Input
              label="¿Quién?"
              value={d.members[0]?.name ?? ''}
              placeholder="Ej. Mi hijo"
              maxLength={40}
              onChange={(e) => {
                const name = e.target.value;
                setD((x) => ({
                  ...x,
                  name,
                  members: name
                    ? [{ ...(x.members[0] ?? newMember(name)), name, uid: undefined }]
                    : [],
                }));
              }}
            />
            {!pot && known.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {known.map((k) => (
                  <Chip
                    key={k.name}
                    active={d.members[0]?.name === k.name}
                    onClick={() => setD((x) => ({ ...x, name: k.name, members: [k] }))}
                  >
                    {k.name}
                  </Chip>
                ))}
              </div>
            )}
          </>
        ) : (
          <>
            <Input
              label="¿Qué es?"
              value={d.name}
              placeholder="Ej. Viaje a la playa, seguro del coche"
              maxLength={60}
              onChange={(e) => setD((x) => ({ ...x, name: e.target.value }))}
            />
            <div className="space-y-2">
              <p className="text-sm font-medium text-ink">¿Entre quiénes lo pagan?</p>
              {d.members.map((m) => (
                <div key={m.id} className="flex items-center gap-2">
                  <span className="min-w-0 flex-1 truncate text-ink">
                    {m.name}
                    {m.isMe && ' (tú)'}
                  </span>
                  <input
                    type="number"
                    inputMode="decimal"
                    min={0}
                    max={100}
                    aria-label={`Partes de ${m.name}`}
                    value={m.weight}
                    onChange={(e) =>
                      setMember(m.id, {
                        weight: Math.min(100, Math.max(0, Number(e.target.value) || 0)),
                      })
                    }
                    className="h-10 w-16 rounded-xl border border-line bg-surface px-2 text-center text-ink"
                  />
                  <span className="w-11 text-right text-sm text-muted">
                    {total ? Math.round((m.weight / total) * 100) : 0} %
                  </span>
                  <IconButton
                    label={`Quitar a ${m.name}`}
                    onClick={() =>
                      setD((x) => ({ ...x, members: x.members.filter((y) => y.id !== m.id) }))
                    }
                  >
                    <X className="h-4 w-4" />
                  </IconButton>
                </div>
              ))}
              <p className="text-xs text-muted">
                1 y 1 es mitad y mitad. Si a alguien le toca el doble, ponle 2.
              </p>
              <div className="flex flex-wrap gap-2">
                {!d.members.some((m) => m.isMe) && (
                  <Chip onClick={() => addPerson(newMember(myName, { isMe: true }))}>+ Yo</Chip>
                )}
                {missing.map((k) => (
                  <Chip key={k.name} onClick={() => addPerson(k)}>
                    + {k.name}
                  </Chip>
                ))}
              </div>
              <div className="flex items-end gap-2">
                <div className="flex-1">
                  <Input
                    label="Agregar a alguien"
                    value={extra}
                    maxLength={40}
                    placeholder="Nombre"
                    onChange={(e) => setExtra(e.target.value)}
                  />
                </div>
                <Button
                  variant="secondary"
                  aria-label="Agregar persona"
                  disabled={!extra.trim()}
                  onClick={() => {
                    addPerson(newMember(extra.trim()));
                    setExtra('');
                  }}
                >
                  <Plus className="h-5 w-5" />
                </Button>
              </div>
            </div>
            {trips.length > 0 && (
              <Select
                label="¿Es de un viaje?"
                value={d.tripId ?? ''}
                onChange={(e) => setD((x) => ({ ...x, tripId: e.target.value || undefined }))}
                options={[
                  { value: '', label: 'No' },
                  ...trips
                    .filter((t) => !t.archived || t.id === d.tripId)
                    .map((t) => ({ value: t.id, label: t.name })),
                ]}
              />
            )}
            {tripCharges.length > 0 && (
              <label className="flex items-start gap-3 rounded-xl bg-surface-2 p-3 text-sm text-ink">
                <input
                  type="checkbox"
                  checked={withTrip}
                  onChange={(e) => setWithTrip(e.target.checked)}
                  className="mt-0.5 h-5 w-5 accent-[var(--a-600)]"
                />
                <span>
                  Incluir {tripCharges.length} {tripCharges.length === 1 ? 'compra' : 'compras'} con
                  tarjeta que ya anotaste (
                  <Money cents={tripCharges.reduce((s, t) => s + t.amountMxnCents, 0)} />
                  ). Las que vengan entran solas.
                </span>
              </label>
            )}
          </>
        )}
        <Select
          label="¿En qué tarjeta está?"
          value={d.accountId ?? ''}
          onChange={(e) => setD((x) => ({ ...x, accountId: e.target.value || null }))}
          options={[
            { value: '', label: 'En varias o no sé' },
            ...cards.map((c) => ({ value: c.id, label: c.name })),
          ]}
        />
        <MoneyInput
          label="¿Cuánto se debe ya de esto?"
          value={d.openingCents}
          onChange={(v) => setD((x) => ({ ...x, openingCents: v }))}
          hint="Solo lo que no has anotado como compra en Fina. Ya debe estar dentro del saldo de la tarjeta."
        />
        <Input
          label="¿Para cuándo lo quieren terminar? (opcional)"
          type="date"
          value={d.dueDate ?? ''}
          onChange={(e) => setD((x) => ({ ...x, dueDate: e.target.value || undefined }))}
          hint="Fina te dice cuánto abonar cada mes."
        />
        <Input
          label="Nota (opcional)"
          value={d.note ?? ''}
          maxLength={300}
          onChange={(e) => setD((x) => ({ ...x, note: e.target.value || undefined }))}
        />
      </div>
    </Sheet>
  );
}

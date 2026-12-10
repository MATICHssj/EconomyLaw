import { useEffect, useState } from 'react';
import { newId, newWish, todayISO, type Wish } from '@fina/core';
import { saveDoc } from '@/lib/actions';
import { useData } from '@/stores/data';
import { Button, Chip, Input, MoneyInput, Sheet } from '@/components/ui';
import { useWorkTime } from './useWork';

const WAITS = [
  { days: 1, label: '1 día' },
  { days: 3, label: '3 días' },
  { days: 7, label: '1 semana' },
  { days: 30, label: '1 mes' },
];

/** Agregar algo a la lista de deseos: nombre, precio y cuántos días esperar. */
export function WishSheet({
  open,
  onClose,
  initial,
}: {
  open: boolean;
  onClose: () => void;
  initial?: { name?: string; priceCents?: number };
}) {
  const defaultWait = useData((s) => s.settings.saving?.wishWaitDays ?? 3);
  const [name, setName] = useState('');
  const [price, setPrice] = useState(0);
  const [link, setLink] = useState('');
  const [wait, setWait] = useState(defaultWait);
  const work = useWorkTime();
  useEffect(() => {
    if (!open) return;
    setName(initial?.name ?? '');
    setPrice(initial?.priceCents ?? 0);
    setLink('');
    setWait(defaultWait);
  }, [open, initial?.name, initial?.priceCents, defaultWait]);
  const hours = price > 0 ? work.label(price) : null;
  const save = async () => {
    const wish: Wish = newWish({
      id: newId(),
      name,
      priceCents: price,
      today: todayISO(),
      waitDays: wait,
      link,
    });
    await saveDoc('wishes', wish, `Anotado. En ${wait === 1 ? '1 día' : `${wait} días`} te pregunto si todavía lo quieres.`);
    onClose();
  };
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Algo que quiero comprar"
      footer={
        <Button block disabled={!name.trim() || price <= 0} onClick={() => void save()}>
          Agregar a mi lista
        </Button>
      }
    >
      <div className="space-y-4">
        <Input
          label="¿Qué es?"
          value={name}
          maxLength={60}
          placeholder="Ej. tenis para correr"
          onChange={(e) => setName(e.target.value)}
        />
        <MoneyInput
          label="¿Cuánto cuesta?"
          value={price}
          onChange={setPrice}
          hint={hours ? `Te cuesta ${hours}.` : undefined}
        />
        <div>
          <p className="mb-1.5 text-sm font-medium text-ink">¿Cuánto esperas antes de decidir?</p>
          <div className="flex flex-wrap gap-2">
            {WAITS.map((w) => (
              <Chip key={w.days} active={wait === w.days} onClick={() => setWait(w.days)}>
                {w.label}
              </Chip>
            ))}
          </div>
          <p className="mt-1.5 text-sm text-muted">
            Si después de esperar todavía lo quieres, cómpralo sin culpa.
          </p>
        </div>
        <Input
          label="Liga de la tienda (opcional)"
          value={link}
          inputMode="url"
          placeholder="https://"
          onChange={(e) => setLink(e.target.value)}
        />
      </div>
    </Sheet>
  );
}

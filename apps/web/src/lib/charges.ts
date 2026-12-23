import { useMemo } from 'react';
import { create } from 'zustand';
import { unusualCharges, type ChargeAlert } from '@fina/core';
import { useToday } from '@/lib/finance';
import { useData } from '@/stores/data';

/** Avisos de cobros raros que ya revisaste ("sí lo reconozco"), solo en este dispositivo. */
const KEY = 'fina:charges-ok';

function load(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '[]') as unknown;
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function persist(ids: string[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(ids));
  } catch {
    /* sin almacenamiento */
  }
}

export const useChargesOk = create<{
  ids: string[];
  ok(id: string): void;
  undo(id: string): void;
}>((set, get) => ({
  ids: load(),
  ok(id) {
    const ids = [...get().ids.filter((x) => x !== id), id].slice(-300);
    set({ ids });
    persist(ids);
  },
  undo(id) {
    const ids = get().ids.filter((x) => x !== id);
    set({ ids });
    persist(ids);
  },
}));

/** Cobros raros pendientes de revisar. */
export function useChargeAlerts(): ChargeAlert[] {
  const txs = useData((s) => s.data.transactions);
  const today = useToday();
  const ok = useChargesOk((s) => s.ids);
  const all = useMemo(() => unusualCharges(txs, today), [txs, today]);
  return useMemo(() => all.filter((a) => !ok.includes(a.id)), [all, ok]);
}

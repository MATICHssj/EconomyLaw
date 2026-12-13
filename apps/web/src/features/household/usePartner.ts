import { whoseForDate, type Household } from '@fina/core';
import { useData, type SpaceFilter } from '@/stores/data';
import { useSession } from '@/stores/session';

/** Datos del hogar para los selectores "¿De quién es?" y "¿Quién pagó?". */
export function usePartner() {
  const household = useData((s) => s.household);
  // Con cuenta, tu uid; sin cuenta ("pareja en este teléfono"), "local".
  const sessionUid = useSession((s) => s.user?.uid ?? null);
  const backendUid = useData((s) => s.backend?.uid ?? null);
  const uid = sessionUid ?? backendUid;
  const partnerUid = household?.members.find((m) => m !== uid) ?? null;
  return {
    household,
    uid,
    partner: partnerUid
      ? { uid: partnerUid, name: household?.memberNames[partnerUid] ?? 'Tu pareja' }
      : null,
  };
}

/** "De quién es" el gasto: solo mío (personal), de los dos, o solo de mi pareja. */
export type Whose = 'mine' | 'both' | 'partner';

/**
 * Qué viene marcado al anotar: si estás viendo lo de la casa o un viaje compartido, de
 * los dos; si estás en "Mío", tuyo; si no, lo que eligieron para hoy (o lo normal).
 */
export function defaultWhose(p: {
  household: Household | null;
  spaceFilter: SpaceFilter;
  sharedTrip?: boolean;
  date: string;
}): Whose {
  if (!p.household) return 'mine';
  if (p.spaceFilter === 'household' || p.sharedTrip) return 'both';
  if (p.spaceFilter === 'personal') return 'mine';
  return whoseForDate(p.household, p.date);
}

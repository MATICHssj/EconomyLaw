import { useData } from '@/stores/data';
import { useSession } from '@/stores/session';

/** Datos del hogar para los selectores "¿De quién es?" y "¿Quién pagó?". */
export function usePartner() {
  const household = useData((s) => s.household);
  const uid = useSession((s) => s.user?.uid ?? null);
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

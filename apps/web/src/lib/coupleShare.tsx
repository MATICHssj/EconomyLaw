import { useEffect, useMemo } from 'react';
import { addMonthsKey, buildMemberSummary, monthKey, type MemberSummary } from '@fina/core';
import { usePartner } from '@/features/household/usePartner';
import { useData } from '@/stores/data';
import { useCardPots } from './cardpots';
import { useToday } from './finance';

const WAIT_MS = 2500;
/** Comparar sin la hora ni el orden de las claves (Firestore no lo conserva). */
const same = (s: MemberSummary | null) =>
  s
    ? JSON.stringify({ ...s, updatedAt: '' }, (_k, v: unknown) =>
        v && typeof v === 'object' && !Array.isArray(v)
          ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1)))
          : v,
      )
    : '';

/**
 * Con dos cuentas, sube al hogar solo los totales que elegiste compartir y los quita si
 * apagas todo. Tus movimientos personales nunca salen de tu espacio.
 */
export function CoupleSharePublisher() {
  const household = useData((s) => s.household);
  const active = useData((s) => s.ready && s.backend?.kind === 'firebase');
  return active && household && !household.local ? <Publisher /> : null;
}

function Publisher() {
  const { household, uid } = usePartner();
  const share = useData((s) => s.settings.coupleShare);
  const summaries = useData((s) => s.summaries);
  const accounts = useData((s) => s.data.accounts);
  const transactions = useData((s) => s.data.transactions);
  const investments = useData((s) => s.data.investments);
  const cards = useCardPots();
  const month = monthKey(useToday());
  const next = useMemo(
    () =>
      household && uid && household.members.includes(uid)
        ? buildMemberSummary({
            household,
            meUid: uid,
            share,
            accounts,
            balances: cards.balances,
            transactions,
            investments,
            cards,
            months: [addMonthsKey(month, -1), month],
            updatedAt: '',
          })
        : null,
    [household, uid, share, accounts, transactions, investments, cards, month],
  );
  const current = summaries?.find((s) => s.uid === uid) ?? null;
  const hid = household?.id;
  const changed = summaries !== null && same(next) !== same(current);
  useEffect(() => {
    if (!changed || !hid || !uid) return;
    // Al dejar de compartir se quita de inmediato; lo demás espera a que termines de anotar.
    const t = setTimeout(
      () => {
        void (async () => {
          const { deleteDoc, doc, setDoc } = await import('firebase/firestore');
          const { firebase } = await import('./firebase');
          const ref = doc(firebase().db, 'households', hid, 'summaries', uid);
          if (next) await setDoc(ref, { ...next, updatedAt: new Date().toISOString() });
          else await deleteDoc(ref);
        })().catch(() => {});
      },
      next && next.shares.length >= (current?.shares.length ?? 0) ? WAIT_MS : 0,
    );
    return () => clearTimeout(t);
  }, [changed, next, current, hid, uid]);
  return null;
}

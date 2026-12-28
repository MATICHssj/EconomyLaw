import {
  CoupleShareSchema,
  HOUSEHOLD_COLLECTIONS,
  inviteCode,
  newId,
  numericCode,
  todayISO,
  type DayWhose,
  type Household,
  type Transaction,
} from '@fina/core';
import { getDocs, useData } from '@/stores/data';
import { useSession } from '@/stores/session';
import { toast } from '@/stores/ui';
import { clean, commitWithUndo, type Change } from './actions';
import type { Space, WriteOp } from './backend/types';

/** Tu id en el hogar: el de tu cuenta o "local" si usas la app sin cuenta. */
export function myUid(): string | null {
  return useSession.getState().user?.uid ?? useData.getState().backend?.uid ?? null;
}

/** Empezar sin compartir ningún total. */
const NO_SHARE = CoupleShareSchema.parse({});

/** Id de tu pareja cuando los dos usan este mismo teléfono (sin cuenta). */
export const LOCAL_PARTNER = 'local-partner';

function isLocal(): boolean {
  return useData.getState().backend?.kind === 'local';
}

/** Pareja en este teléfono: sin cuenta ni invitaciones, los dos anotan aquí. */
export async function createLocalHousehold(p: {
  myName: string;
  partnerName: string;
  splitMode: Household['splitMode'];
  usualWhose: DayWhose;
  /** Cada quien en su teléfono (aquí solo lo tuyo y lo que anotes de los dos). */
  perPhone?: boolean;
}): Promise<void> {
  const backend = useData.getState().backend;
  if (!backend || backend.kind !== 'local')
    throw new Error('Esto es solo para usar la app sin cuenta.');
  const me = backend.uid;
  const h: Household = {
    id: newId(),
    name: `${p.myName.trim() || 'Yo'} y ${p.partnerName.trim() || 'mi pareja'}`.slice(0, 60),
    members: [me, LOCAL_PARTNER],
    memberNames: {
      [me]: p.myName.trim() || 'Yo',
      [LOCAL_PARTNER]: p.partnerName.trim() || 'Mi pareja',
    },
    splitMode: p.splitMode,
    weights: {},
    fundTargets: {},
    usualWhose: p.usualWhose,
    local: true,
    ...(p.perPhone && { perPhone: true }),
    createdBy: me,
    createdAt: new Date().toISOString(),
  };
  await backend.setMeta({ household: h });
}

/** Hoy compartimos todo / hoy cada quien lo suyo (o lo normal, si se elige lo mismo). */
export async function setDayWhose(household: Household, whose: DayWhose): Promise<void> {
  await updateHousehold(household.id, { dayWhose: { date: todayISO(), whose } });
  toast(
    whose === 'both'
      ? 'Hoy lo que anoten queda como de los dos.'
      : 'Hoy lo que anoten queda como de cada quien.',
    'success',
  );
}

/**
 * Modo pareja / familia (requiere cuenta en la nube). Cada quien conserva sus
 * cuentas personales privadas; lo compartido vive en households/{hid}.
 */
async function fs() {
  const m = await import('firebase/firestore');
  const { firebase } = await import('./firebase');
  return { ...m, db: firebase().db };
}

function me() {
  const u = useSession.getState().user;
  if (!u || useSession.getState().mode !== 'firebase')
    throw new Error('Necesitas iniciar sesión con tu cuenta para usar el modo pareja.');
  if (!u.emailVerified)
    throw new Error('Por seguridad, primero verifica tu correo (revisa tu bandeja de entrada).');
  const name = useData.getState().profile?.name || u.name || 'Yo';
  return { uid: u.uid, name };
}

export async function createHousehold(
  name: string,
  splitMode: Household['splitMode'],
  myIncomeCents?: number,
): Promise<string> {
  const { uid, name: myName } = me();
  const { doc, setDoc, db } = await fs();
  const hid = newId();
  const h: Omit<Household, 'id'> = {
    name,
    members: [uid],
    memberNames: { [uid]: myName },
    splitMode,
    weights: myIncomeCents ? { [uid]: myIncomeCents } : {},
    fundTargets: {},
    createdBy: uid,
    createdAt: new Date().toISOString(),
  };
  await setDoc(doc(db, 'households', hid), h);
  await useData.getState().updateProfile({ householdId: hid });
  return hid;
}

/** Crea un código de invitación de 6 letras válido por 7 días. */
export async function createInvite(hid: string): Promise<string> {
  const { uid } = me();
  const { doc, setDoc, db } = await fs();
  const code = inviteCode(6);
  await setDoc(doc(db, 'householdInvites', code), {
    hid,
    createdBy: uid,
    expiresAtMs: Date.now() + 7 * 86_400_000,
  });
  return code;
}

export async function joinHousehold(rawCode: string, myIncomeCents?: number): Promise<void> {
  const { uid, name } = me();
  const code = rawCode.trim().toUpperCase();
  const { doc, getDoc, updateDoc, arrayUnion, db } = await fs();
  const inv = await getDoc(doc(db, 'householdInvites', code));
  if (!inv.exists()) throw new Error('Ese código no existe. Revísalo con tu pareja.');
  const { hid, expiresAtMs } = inv.data() as { hid: string; expiresAtMs: number };
  if (expiresAtMs < Date.now()) throw new Error('El código ya venció. Pide uno nuevo.');
  await updateDoc(doc(db, 'households', hid), {
    members: arrayUnion(uid),
    [`memberNames.${uid}`]: name,
    ...(myIncomeCents ? { [`weights.${uid}`]: myIncomeCents } : {}),
    joinCode: code,
  });
  await useData.getState().updateProfile({ householdId: hid });
}

export async function updateHousehold(
  hid: string,
  patch: Partial<
    Pick<
      Household,
      | 'name'
      | 'splitMode'
      | 'weights'
      | 'memberNames'
      | 'providerUid'
      | 'allowanceCents'
      | 'fundTargets'
      | 'usualWhose'
      | 'dayWhose'
      | 'perPhone'
    >
  >,
): Promise<void> {
  const s = useData.getState();
  if (isLocal()) {
    if (!s.household || s.household.id !== hid) return;
    await s.backend!.setMeta({ household: { ...s.household, ...patch } });
    return;
  }
  const { doc, updateDoc, db } = await fs();
  await updateDoc(doc(db, 'households', hid), patch);
}

export async function leaveHousehold(hid: string): Promise<void> {
  if (isLocal()) {
    // En este teléfono no hay nadie más que lo vea: lo de los dos se pasa a lo tuyo.
    const s = useData.getState();
    const ops: WriteOp[] = [];
    for (const col of HOUSEHOLD_COLLECTIONS)
      for (const d of s.data[col].filter((x) => x.space === 'household')) {
        const { space: _s, ...doc } = d;
        ops.push({ type: 'delete', space: 'household', col, id: d.id });
        ops.push({ type: 'put', space: 'personal', col, doc });
      }
    if (ops.length) await s.write(ops);
    await s.backend!.setMeta({ household: null });
    return;
  }
  const { uid } = me();
  const { doc, writeBatch, arrayRemove, db } = await fs();
  // Lo que compartías se quita al salir, y con otro hogar se vuelve a elegir desde cero.
  await useData.getState().updateSettings({ coupleShare: NO_SHARE });
  const batch = writeBatch(db);
  batch.delete(doc(db, 'households', hid, 'summaries', uid));
  batch.update(doc(db, 'households', hid), { members: arrayRemove(uid) });
  await batch.commit();
  await useData.getState().updateProfile({ householdId: null });
}

// ——————————————————— WhatsApp ———————————————————

/** Código de 6 dígitos (10 min) que el usuario manda por WhatsApp: "vincular 123456". */
export async function createWhatsAppLinkCode(): Promise<string> {
  const { uid } = me();
  const { doc, setDoc, db } = await fs();
  for (let i = 0; i < 3; i++) {
    const code = numericCode(6);
    try {
      await setDoc(doc(db, 'linkCodes', code), { uid, expiresAtMs: Date.now() + 10 * 60_000 });
      return code;
    } catch {
      /* colisión: intenta otro */
    }
  }
  throw new Error('No se pudo crear el código. Intenta de nuevo.');
}

// ——————————————————— Un día compartido, otro cada quien ———————————————————

type DayTx = Transaction & { space: Space };

/** Gastos que se pueden pasar de "míos" a "de los dos" (y al revés) por día. */
export function dayShareable(t: DayTx): boolean {
  return (
    t.kind === 'expense' &&
    !t.splitId &&
    !t.installmentPlanId &&
    !t.loanId &&
    !t.goalId &&
    !t.debtId &&
    !t.tandaId &&
    !t.investmentId &&
    !t.tripId &&
    !t.paySplitId &&
    !t.autoSave
  );
}

/** Cómo quedó un día: todo de los dos, cada quien lo suyo o un poco de todo. */
export function dayShareState(txs: DayTx[]): 'both' | 'mine' | 'mixed' | null {
  const items = txs.filter(dayShareable);
  if (!items.length) return null;
  const shared = items.filter((t) => t.space === 'household' && !t.sharedFor).length;
  if (shared === items.length) return 'both';
  if (shared === 0) return 'mine';
  return 'mixed';
}

/**
 * "Ese día compartimos todo" o "ese día cada quien pagó lo suyo": cambia los gastos del
 * día de una vez. Lo que pagaste tú vuelve a ser tuyo; lo que pagó tu pareja queda como
 * suyo (así nadie le debe al otro por ese día).
 */
export function dayShareChanges(
  date: string,
  whose: DayWhose,
): { changes: Change[]; toShared: number; toMine: number; toPartner: number } {
  const uid = myUid();
  const txs = getDocs('transactions').filter((t) => t.date === date && dayShareable(t));
  const changes: Change[] = [];
  let toShared = 0;
  let toMine = 0;
  let toPartner = 0;
  const stamp = new Date().toISOString();
  for (const t of txs) {
    const before = clean(t);
    if (whose === 'both') {
      if (t.space === 'personal') {
        const after: Transaction = { ...before, createdBy: uid ?? undefined, updatedAt: stamp };
        changes.push(
          { space: 'personal', col: 'transactions', before, after: null },
          { space: 'household', col: 'transactions', before: null, after },
        );
        toShared++;
      } else if (t.sharedFor) {
        const { sharedFor: _f, ...rest } = before;
        changes.push({
          space: 'household',
          col: 'transactions',
          before,
          after: { ...rest, updatedAt: stamp },
        });
        toShared++;
      }
      continue;
    }
    if (t.space !== 'household') continue;
    const payer = t.paidBy ?? t.createdBy ?? uid;
    if (payer === uid) {
      const { sharedFor: _f, paidBy: _p, createdBy: _c, ...rest } = before;
      changes.push(
        { space: 'household', col: 'transactions', before, after: null },
        {
          space: 'personal',
          col: 'transactions',
          before: null,
          after: { ...rest, updatedAt: stamp },
        },
      );
      toMine++;
    } else if (payer && t.sharedFor !== payer && t.sharedFor !== uid) {
      changes.push({
        space: 'household',
        col: 'transactions',
        before,
        after: { ...before, sharedFor: payer, updatedAt: stamp },
      });
      toPartner++;
    }
  }
  return { changes, toShared, toMine, toPartner };
}

export async function shareDay(date: string, whose: DayWhose): Promise<number> {
  const { changes, toShared, toMine, toPartner } = dayShareChanges(date, whose);
  const n = whose === 'both' ? toShared : toMine + toPartner;
  const h = useData.getState().household;
  if (h && date === todayISO() && h.dayWhose?.whose !== whose)
    await updateHousehold(h.id, { dayWhose: { date, whose } });
  if (!changes.length) {
    toast('Ese día ya estaba así.', 'info');
    return 0;
  }
  await commitWithUndo(
    changes,
    whose === 'both'
      ? `Listo: ${n} ${n === 1 ? 'gasto quedó' : 'gastos quedaron'} de los dos.`
      : `Listo: cada quien con lo suyo (${n} ${n === 1 ? 'gasto' : 'gastos'}).`,
  );
  return n;
}

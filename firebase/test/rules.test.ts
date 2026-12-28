import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { arrayRemove, arrayUnion, collection, deleteDoc, doc, getDoc, getDocs, setDoc, updateDoc, writeBatch } from 'firebase/firestore';

let env: RulesTestEnvironment;
const tx = (id: string, extra: Record<string, unknown> = {}) => ({ id, kind: 'expense', amountCents: 3000, amountMxnCents: 3000, date: '2025-11-20', description: 'galleta', tags: [], ...extra });

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-fina',
    firestore: { rules: readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8'), host: '127.0.0.1', port: 8080 },
  });
});
afterAll(async () => env.cleanup());
beforeEach(async () => env.clearFirestore());

describe('correo sin confirmar', () => {
  it('no puede leer ni escribir nada hasta confirmar su correo', async () => {
    const nuevo = env.authenticatedContext('ana', { email_verified: false }).firestore();
    await assertFails(setDoc(doc(nuevo, 'users/ana'), { profile: { name: 'Ana' } }));
    await assertFails(getDoc(doc(nuevo, 'users/ana/transactions/t1')));
    const confirmado = env.authenticatedContext('ana', { email_verified: true }).firestore();
    await assertSucceeds(setDoc(doc(confirmado, 'users/ana'), { profile: { name: 'Ana' } }));
  });
});

describe('datos personales', () => {
  it('cada quien lee y escribe solo lo suyo', async () => {
    const ana = env.authenticatedContext('ana', { email_verified: true }).firestore();
    const beto = env.authenticatedContext('beto', { email_verified: true }).firestore();
    await assertSucceeds(setDoc(doc(ana, 'users/ana/transactions/t1'), tx('t1')));
    await assertSucceeds(getDoc(doc(ana, 'users/ana/transactions/t1')));
    await assertFails(getDoc(doc(beto, 'users/ana/transactions/t1')));
    await assertFails(setDoc(doc(beto, 'users/ana/transactions/t2'), tx('t2')));
    await assertFails(getDocs(collection(beto, 'users/ana/transactions')));
  });
  it('sin sesión no se puede nada', async () => {
    const anon = env.unauthenticatedContext().firestore();
    await assertFails(getDoc(doc(anon, 'users/ana')));
    await assertFails(setDoc(doc(anon, 'users/ana/transactions/t1'), tx('t1')));
  });
  it('valida montos enteros, tipos y fechas', async () => {
    const ana = env.authenticatedContext('ana', { email_verified: true }).firestore();
    await assertFails(setDoc(doc(ana, 'users/ana/transactions/t1'), tx('t1', { amountCents: 30.5 })));
    await assertFails(setDoc(doc(ana, 'users/ana/transactions/t1'), tx('t1', { amountCents: -100 })));
    await assertFails(setDoc(doc(ana, 'users/ana/transactions/t1'), tx('t1', { kind: 'hack' })));
    await assertFails(setDoc(doc(ana, 'users/ana/transactions/t1'), tx('t1', { date: 'ayer' })));
    await assertFails(setDoc(doc(ana, 'users/ana/transactions/t1'), tx('otro-id')));
    await assertFails(setDoc(doc(ana, 'users/ana/secretos/x'), { id: 'x' }));
  });
  it('garantía con fecha válida y pocas fotos por gasto', async () => {
    const ana = env.authenticatedContext('ana', { email_verified: true }).firestore();
    const ok = tx('t1', { warrantyUntil: '2027-12-10', attachments: ['local:abc'] });
    await assertSucceeds(setDoc(doc(ana, 'users/ana/transactions/t1'), ok));
    await assertFails(setDoc(doc(ana, 'users/ana/transactions/t1'), { ...ok, warrantyUntil: 'un año' }));
    await assertFails(
      setDoc(doc(ana, 'users/ana/transactions/t1'), {
        ...ok,
        attachments: Array.from({ length: 11 }, (_, i) => `local:${i}`),
      }),
    );
  });
  it('lista de deseos: precio en centavos, fechas y estado válidos', async () => {
    const ana = env.authenticatedContext('ana', { email_verified: true }).firestore();
    const wish = { id: 'w1', name: 'Tenis', priceCents: 180000, addedOn: '2026-12-01', readyOn: '2026-12-04', status: 'waiting', impulse: false, createdAt: '2026-12-01T10:00:00Z' };
    await assertSucceeds(setDoc(doc(ana, 'users/ana/wishes/w1'), wish));
    await assertFails(setDoc(doc(ana, 'users/ana/wishes/w1'), { ...wish, priceCents: 10.5 }));
    await assertFails(setDoc(doc(ana, 'users/ana/wishes/w1'), { ...wish, status: 'robado' }));
    await assertFails(setDoc(doc(ana, 'users/ana/wishes/w1'), { ...wish, readyOn: 'luego' }));
    await assertFails(setDoc(doc(env.authenticatedContext('beto', { email_verified: true }).firestore(), 'users/ana/wishes/w2'), { ...wish, id: 'w2' }));
  });
  it('recibos de nómina: montos en centavos, fecha y listas cortas', async () => {
    const ana = env.authenticatedContext('ana', { email_verified: true }).firestore();
    const line = { code: '001', label: 'Sueldo', cents: 900000 };
    const slip = { id: 'U1', employer: 'Empresa', paidOn: '2026-11-30', grossCents: 900000, isrCents: 75000, imssCents: 21245, otherDeductionsCents: 0, otherPaymentsCents: 0, netCents: 803755, perceptions: [line], deductions: [], otherPayments: [], txId: null, createdAt: '2026-11-30T10:00:00Z' };
    await assertSucceeds(setDoc(doc(ana, 'users/ana/payslips/U1'), slip));
    await assertFails(setDoc(doc(ana, 'users/ana/payslips/U1'), { ...slip, netCents: 10.5 }));
    await assertFails(setDoc(doc(ana, 'users/ana/payslips/U1'), { ...slip, paidOn: 'ayer' }));
    await assertFails(setDoc(doc(ana, 'users/ana/payslips/U1'), { ...slip, perceptions: Array.from({ length: 31 }, () => line) }));
    await assertFails(setDoc(doc(env.authenticatedContext('beto', { email_verified: true }).firestore(), 'users/ana/payslips/U2'), { ...slip, id: 'U2' }));
  });
  it('reparto de quincena: fecha, monto y renglones limitados', async () => {
    const ana = env.authenticatedContext('ana', { email_verified: true }).firestore();
    const line = { name: 'Para mi mamá', kind: 'give', amountCents: 150000, categoryId: 'family_support', accountId: null, goalId: null };
    const split = { id: 'r1', date: '2026-12-15', incomeCents: 1450000, accountId: 'bbva', lines: [line], createdAt: '2026-12-15T10:00:00Z' };
    await assertSucceeds(setDoc(doc(ana, 'users/ana/paySplits/r1'), split));
    await assertFails(setDoc(doc(ana, 'users/ana/paySplits/r1'), { ...split, incomeCents: -5 }));
    await assertFails(setDoc(doc(ana, 'users/ana/paySplits/r1'), { ...split, date: 'quincena' }));
    await assertFails(setDoc(doc(ana, 'users/ana/paySplits/r1'), { ...split, lines: Array.from({ length: 31 }, () => line) }));
    await assertFails(setDoc(doc(env.authenticatedContext('beto', { email_verified: true }).firestore(), 'users/ana/paySplits/r2'), { ...split, id: 'r2' }));
  });
  it('quién debe qué: monto en centavos y personas limitadas, solo lo tuyo', async () => {
    const ana = env.authenticatedContext('ana', { email_verified: true }).firestore();
    const member = { id: 'yo', name: 'Yo', isMe: true, weight: 1 };
    const pot = { id: 'p1', name: 'Viaje', kind: 'project', accountId: null, openingCents: 500000, members: [member], archived: false, createdAt: '2026-12-15T10:00:00Z' };
    await assertSucceeds(setDoc(doc(ana, 'users/ana/cardPots/p1'), pot));
    await assertFails(setDoc(doc(ana, 'users/ana/cardPots/p1'), { ...pot, openingCents: -1 }));
    await assertFails(setDoc(doc(ana, 'users/ana/cardPots/p1'), { ...pot, members: [] }));
    await assertFails(setDoc(doc(ana, 'users/ana/cardPots/p1'), { ...pot, members: Array.from({ length: 11 }, () => member) }));
    await assertFails(setDoc(doc(ana, 'users/ana/cardPots/p1'), { ...pot, kind: 'otro' }));
    await assertFails(getDoc(doc(env.authenticatedContext('beto', { email_verified: true }).firestore(), 'users/ana/cardPots/p1')));
  });
  it('mis hojas: tamaño limitado y solo de quien las hizo', async () => {
    const ana = env.authenticatedContext('ana', { email_verified: true }).firestore();
    const sheet = { id: 'h1', name: 'Pagos', icon: 'i:card', mode: 'remaining', goalCents: 500000, people: ['Ana'], columns: [{ id: 'a', name: 'Monto', type: 'money' }], rows: [{ id: 'r', v: { a: 100 } }], pinned: false, archived: false, createdAt: 'x', updatedAt: 'x' };
    const ref = doc(ana, 'users/ana/trackers/h1');
    await assertSucceeds(setDoc(ref, sheet));
    await assertFails(setDoc(ref, { ...sheet, name: '' }));
    await assertFails(setDoc(ref, { ...sheet, mode: 'otro' }));
    await assertFails(setDoc(ref, { ...sheet, goalCents: -1 }));
    await assertFails(setDoc(ref, { ...sheet, columns: [] }));
    await assertFails(setDoc(ref, { ...sheet, rows: Array.from({ length: 401 }, () => ({ id: 'r', v: {} })) }));
    await assertFails(getDoc(doc(env.authenticatedContext('beto', { email_verified: true }).firestore(), 'users/ana/trackers/h1')));
  });
  it('viajes: fechas válidas y nombre corto', async () => {
    const ana = env.authenticatedContext('ana', { email_verified: true }).firestore();
    const trip = { id: 'v1', name: 'Cancún', startDate: '2026-04-01', endDate: '2026-04-05', items: [], budget: { food: 250000 } };
    await assertSucceeds(setDoc(doc(ana, 'users/ana/trips/v1'), trip));
    await assertFails(setDoc(doc(ana, 'users/ana/trips/v1'), { ...trip, endDate: '2026-03-01' }));
    await assertFails(setDoc(doc(ana, 'users/ana/trips/v1'), { ...trip, startDate: 'pronto' }));
    await assertFails(setDoc(doc(ana, 'users/ana/trips/v1'), { ...trip, name: 'x'.repeat(61) }));
    await assertFails(setDoc(doc(env.authenticatedContext('beto', { email_verified: true }).firestore(), 'users/ana/trips/v2'), { ...trip, id: 'v2' }));
  });
  it('registro de errores: solo agregar, tamaño limitado y solo lo tuyo', async () => {
    const ana = env.authenticatedContext('ana', { email_verified: true }).firestore();
    const beto = env.authenticatedContext('beto', { email_verified: true }).firestore();
    const err = { at: '2026-11-25T10:00:00Z', message: 'TypeError: x is undefined', route: '#/viajes', version: '0.1.3', build: '3', platform: 'android-apk', count: 1 };
    await assertSucceeds(setDoc(doc(ana, 'users/ana/errors/e1'), err));
    await assertFails(setDoc(doc(ana, 'users/ana/errors/e1'), { ...err, count: 2 }));
    await assertFails(setDoc(doc(ana, 'users/ana/errors/e2'), { ...err, message: 'x'.repeat(301) }));
    await assertFails(setDoc(doc(ana, 'users/ana/errors/e3'), { ...err, montos: [1, 2] }));
    await assertFails(setDoc(doc(beto, 'users/ana/errors/e4'), err));
    await assertFails(getDoc(doc(beto, 'users/ana/errors/e1')));
  });
  it('perfil: solo profile y settings', async () => {
    const ana = env.authenticatedContext('ana', { email_verified: true }).firestore();
    await assertSucceeds(setDoc(doc(ana, 'users/ana'), { profile: { name: 'Ana', level: 'basic' } }));
    await assertFails(setDoc(doc(ana, 'users/ana'), { isAdmin: true }));
  });
});

describe('hogar / pareja', () => {
  it('formas de organizarse: se pueden cambiar, pero solo a modos válidos', async () => {
    const ana = env.authenticatedContext('ana', { email_verified: true }).firestore();
    await assertSucceeds(setDoc(doc(ana, 'households/h9'), { name: 'Casa', members: ['ana'], memberNames: { ana: 'Ana' }, createdBy: 'ana', splitMode: 'equal', weights: {} }));
    await assertSucceeds(updateDoc(doc(ana, 'households/h9'), { splitMode: 'one_provider', providerUid: 'ana', allowanceCents: 200000 }));
    await assertSucceeds(updateDoc(doc(ana, 'households/h9'), { splitMode: 'fund', fundTargets: { ana: 300000 } }));
    await assertFails(updateDoc(doc(ana, 'households/h9'), { splitMode: 'cualquiera' }));
    // El día a día: lo normal y "hoy compartimos todo / hoy cada quien".
    await assertSucceeds(updateDoc(doc(ana, 'households/h9'), { usualWhose: 'both' }));
    await assertSucceeds(updateDoc(doc(ana, 'households/h9'), { dayWhose: { date: '2026-12-13', whose: 'mine' } }));
    await assertFails(updateDoc(doc(ana, 'households/h9'), { usualWhose: 'todo' }));
    await assertFails(updateDoc(doc(ana, 'households/h9'), { dayWhose: { date: '2026-12-13', whose: 'mine', extra: 1 } }));
    await assertFails(updateDoc(doc(ana, 'households/h9'), { createdBy: 'eve' }));
  });
  it('crear, invitar y unirse con código; extraños fuera', async () => {
    const ana = env.authenticatedContext('ana', { email_verified: true }).firestore();
    const beto = env.authenticatedContext('beto', { email_verified: true }).firestore();
    const eve = env.authenticatedContext('eve', { email_verified: true }).firestore();
    await assertSucceeds(setDoc(doc(ana, 'households/h1'), { name: 'Casa', members: ['ana'], memberNames: { ana: 'Ana' }, createdBy: 'ana', splitMode: 'equal', weights: {} }));
    await assertFails(setDoc(doc(eve, 'households/h2'), { name: 'X', members: ['eve', 'ana'], createdBy: 'eve' }));
    await assertFails(getDoc(doc(beto, 'households/h1')));
    // Sin invitación válida no puede entrar
    await assertFails(updateDoc(doc(beto, 'households/h1'), { members: arrayUnion('beto'), 'memberNames.beto': 'Beto', joinCode: 'ABCDEF' }));
    await assertSucceeds(setDoc(doc(ana, 'householdInvites/ABCDEF'), { hid: 'h1', createdBy: 'ana', expiresAtMs: Date.now() + 86_400_000 }));
    await assertFails(setDoc(doc(eve, 'householdInvites/ZZZZZZ'), { hid: 'h1', createdBy: 'eve', expiresAtMs: Date.now() + 86_400_000 }));
    await assertSucceeds(updateDoc(doc(beto, 'households/h1'), { members: arrayUnion('beto'), 'memberNames.beto': 'Beto', joinCode: 'ABCDEF' }));
    await assertSucceeds(getDoc(doc(beto, 'households/h1')));
    // Datos compartidos: miembros sí, extraños no
    await assertSucceeds(setDoc(doc(beto, 'households/h1/transactions/t1'), tx('t1')));
    await assertSucceeds(getDoc(doc(ana, 'households/h1/transactions/t1')));
    await assertFails(getDoc(doc(eve, 'households/h1/transactions/t1')));
    // Totales compartidos: cada quien escribe solo los suyos y extraños no los ven
    const sum = (uid: string) => ({ uid, updatedAt: '2026-12-01', months: {}, now: {}, cards: [], shares: ['earned'] });
    await assertSucceeds(setDoc(doc(beto, 'households/h1/summaries/beto'), sum('beto')));
    await assertSucceeds(getDoc(doc(ana, 'households/h1/summaries/beto')));
    await assertFails(getDoc(doc(eve, 'households/h1/summaries/beto')));
    await assertFails(setDoc(doc(ana, 'households/h1/summaries/beto'), sum('beto')));
    await assertFails(deleteDoc(doc(ana, 'households/h1/summaries/beto')));
    await assertFails(setDoc(doc(eve, 'households/h1/summaries/eve'), sum('eve')));
    await assertFails(setDoc(doc(beto, 'households/h1/summaries/beto'), { ...sum('beto'), transactions: [] }));
    await assertSucceeds(deleteDoc(doc(beto, 'households/h1/summaries/beto')));
    // Salir: quita sus totales y a sí mismo en un solo paso
    await assertSucceeds(setDoc(doc(beto, 'households/h1/summaries/beto'), sum('beto')));
    const salir = writeBatch(beto);
    salir.delete(doc(beto, 'households/h1/summaries/beto'));
    salir.update(doc(beto, 'households/h1'), { members: arrayRemove('beto') });
    await assertSucceeds(salir.commit());
    await assertFails(getDoc(doc(beto, 'households/h1')));
    await assertSucceeds(updateDoc(doc(beto, 'households/h1'), { members: arrayUnion('beto'), 'memberNames.beto': 'Beto', joinCode: 'ABCDEF' }));
    // Nadie puede expulsar a otro
    await assertFails(updateDoc(doc(beto, 'households/h1'), { members: ['beto'] }));
    // Un código vencido no sirve
    await env.withSecurityRulesDisabled(async (c) => setDoc(doc(c.firestore(), 'householdInvites/OLDOLD'), { hid: 'h1', createdBy: 'ana', expiresAtMs: Date.now() - 1000 }));
    await assertFails(updateDoc(doc(eve, 'households/h1'), { members: arrayUnion('eve'), joinCode: 'OLDOLD' }));
  });
});

describe('vinculación de WhatsApp', () => {
  it('solo crear tu propio código, que venza pronto, sin leer ni sobrescribir', async () => {
    const ana = env.authenticatedContext('ana', { email_verified: true }).firestore();
    const eve = env.authenticatedContext('eve', { email_verified: true }).firestore();
    await assertSucceeds(setDoc(doc(ana, 'linkCodes/123456'), { uid: 'ana', expiresAtMs: Date.now() + 10 * 60_000 }));
    await assertFails(getDoc(doc(ana, 'linkCodes/123456')));
    await assertFails(setDoc(doc(eve, 'linkCodes/123456'), { uid: 'eve', expiresAtMs: Date.now() + 60_000 }));
    await assertFails(setDoc(doc(eve, 'linkCodes/654321'), { uid: 'ana', expiresAtMs: Date.now() + 60_000 }));
    await assertFails(setDoc(doc(eve, 'linkCodes/111111'), { uid: 'eve', expiresAtMs: Date.now() + 86_400_000 }));
    await assertFails(getDoc(doc(ana, 'waLinks/abc')));
    await assertFails(deleteDoc(doc(ana, 'linkCodes/123456')));
  });
});

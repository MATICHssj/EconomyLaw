import { beforeEach, describe, expect, it } from 'vitest';
import {
  addDays,
  availableMoney,
  cardPotsOverview,
  computeBalances,
  creditOwed,
  FinancingPlanSchema,
  RecurringSchema,
  financingStatus,
  householdMonth,
  newIncomeSource,
  newId,
  parseBackup,
  summarizePeriod,
  todayISO,
  TripSchema,
  whoseForDate,
  type CardPot,
  type Transaction,
} from '@fina/core';
import { LocalBackend } from '@/lib/backend/local';
import {
  applyChanges,
  commitEntries,
  moveMoney,
  newAccount,
  payRecurring,
  resolveDuplicate,
  saveBalanceCheck,
  saveIncomeSources,
  saveDoc,
} from '@/lib/actions';
import { autoPromptDue } from '@/features/home/BalanceCheckSheet';
import { deviceLabel } from '@/lib/device';
import {
  createCardInstallments,
  createFinancing,
  payFinancing,
  prepayFinancing,
  processDueFinancing,
} from '@/lib/financing';
import { getRescue, resetEverything } from '@/lib/reset';
import {
  createLocalHousehold,
  leaveHousehold,
  LOCAL_PARTNER,
  setDayWhose,
  shareDay,
} from '@/lib/household';
import type { DraftLine } from '@/lib/paysplit';
import { backupDue, markBackupDone, snoozeBackup } from '@/lib/exporter';
import { getErrors, recordError, sanitize, clearErrors } from '@/lib/errorLog';
import { useData } from '@/stores/data';
import { useUI } from '@/stores/ui';
import { entries, freshApp, undoLast, waitFor } from '@/test/helpers';

const txs = () => useData.getState().data.transactions;

describe('modo local (IndexedDB)', () => {
  it('guarda, avisa a los suscriptores y sobrevive a reabrir la app', async () => {
    indexedDB.deleteDatabase('fina-local');
    const a = new LocalBackend();
    let seen: unknown[] = [];
    a.subscribe('personal', 'goals', (docs) => (seen = docs));
    const goal = {
      id: 'g1',
      name: 'Viaje',
      emoji: 'i:plane',
      targetCents: 1000000,
      savedCents: 0,
      type: 'normal' as const,
      createdAt: '2026-01-01',
      archived: false,
    };
    await a.write([{ type: 'put', space: 'personal', col: 'goals', doc: goal }]);
    await waitFor(() => seen.length === 1);
    await a.setMeta({ profile: { name: 'Ana' } as never });
    a.dispose();

    const b = new LocalBackend();
    let again: unknown[] = [];
    let name: string | undefined;
    b.subscribe('personal', 'goals', (docs) => (again = docs));
    b.subscribeMeta((m) => (name = m.profile?.name));
    await waitFor(() => again.length === 1 && name === 'Ana');
    await b.write([{ type: 'delete', space: 'personal', col: 'goals', id: 'g1' }]);
    await waitFor(() => again.length === 0);
    b.dispose();
  });
});

describe('anotar (commitEntries) con deshacer', () => {
  beforeEach(async () => {
    await freshApp();
  });

  it('"galleta 30" se guarda en Tiendita y se puede deshacer', async () => {
    await commitEntries(entries('galleta 30'));
    await waitFor(() => txs().length === 1);
    expect(txs()[0]).toMatchObject({ amountCents: 3000, kind: 'expense', categoryId: 'snacks' });
    await undoLast();
    await waitFor(() => txs().length === 0);
  });

  it('MSI, gastos compartidos y préstamos crean sus documentos', async () => {
    await commitEntries(entries('tv 12000 a 12 msi'));
    await commitEntries(entries('cena 900 entre 3'));
    await commitEntries(entries('le presté 200 a juan'));
    await waitFor(() => txs().length === 3);
    const s = useData.getState().data;
    expect(s.installmentPlans).toHaveLength(1);
    expect(s.installmentPlans[0]).toMatchObject({ months: 12, totalCents: 1200000 });
    expect(s.splits).toHaveLength(1);
    expect(txs().find((t) => t.splitId)?.myShareCents).toBe(30000);
    expect(s.loans[0]).toMatchObject({
      person: expect.stringMatching(/juan/i),
      amountCents: 20000,
    });
  });

  it('durante un viaje, el gasto se guarda en ese viaje', async () => {
    const today = todayISO();
    const trip = TripSchema.parse({
      id: 'trip1',
      name: 'Oaxaca',
      startDate: addDays(today, -1),
      endDate: addDays(today, 2),
      createdAt: new Date().toISOString(),
    });
    await saveDoc('trips', trip);
    await waitFor(() => useData.getState().data.trips.length === 1);
    await commitEntries(entries('tlayuda 150'));
    await waitFor(() => txs().length === 1);
    expect(txs()[0]?.tripId).toBe('trip1');
  });
});

describe('¿es el mismo gasto?', () => {
  beforeEach(async () => {
    await freshApp();
  });

  async function setup() {
    await commitEntries(entries('oxxo 245'));
    await waitFor(() => txs().length === 1);
    const manual = txs()[0]!;
    const stamp = new Date().toISOString();
    const bank: Transaction = {
      ...manual,
      id: newId(),
      source: 'notification',
      merchant: 'OXXO SUC 23',
      accountId: 'tarjeta-nu',
      dedupeHash: 'notif-1',
      duplicateOf: manual.id,
      status: 'review',
      createdAt: stamp,
      updatedAt: stamp,
    };
    await applyChanges([{ space: 'personal', col: 'transactions', before: null, after: bank }]);
    await waitFor(() => txs().length === 2);
    return { manual, bank };
  }

  it('"Sí": se queda el tuyo con la cuenta y comercio del banco', async () => {
    const { manual, bank } = await setup();
    await resolveDuplicate(bank.id, true);
    await waitFor(() => txs().length === 1);
    expect(txs()[0]).toMatchObject({
      id: manual.id,
      accountId: 'tarjeta-nu',
      dedupeHash: 'notif-1',
    });
  });

  it('"No": se quedan los dos y ya no se pregunta', async () => {
    const { bank } = await setup();
    await resolveDuplicate(bank.id, false);
    await waitFor(() => !txs().find((t) => t.id === bank.id)?.duplicateOf);
    expect(txs()).toHaveLength(2);
  });
});

describe('mover dinero entre tus cuentas', () => {
  beforeEach(async () => {
    await freshApp();
  });

  it('retiro, pago de tarjeta y apartado: no cuentan como gasto y se pueden deshacer', async () => {
    const bbva = newAccount({ name: 'BBVA', type: 'debit', openingBalanceCents: 1000000 });
    const cash = newAccount({ name: 'Efectivo', type: 'cash', openingBalanceCents: 0 });
    const nu = newAccount({ name: 'Nu', type: 'credit', openingBalanceCents: -300000 });
    const cetes = newAccount({ name: 'Cetes', type: 'investment', openingBalanceCents: 0 });
    for (const a of [bbva, cash, nu, cetes]) await saveDoc('accounts', a);
    await waitFor(() => useData.getState().data.accounts.length === 4);

    await moveMoney({ fromAccountId: bbva.id, toAccountId: cash.id, amountCents: 50000 });
    await moveMoney({ fromAccountId: bbva.id, toAccountId: nu.id, amountCents: 200000 });
    await moveMoney({ fromAccountId: bbva.id, toAccountId: cetes.id, amountCents: 100000 });
    await waitFor(() => txs().length === 3);
    const byTo = (id: string) => txs().find((t) => t.toAccountId === id)!;
    expect(byTo(cash.id)).toMatchObject({ kind: 'transfer', description: 'Retiro de BBVA' });
    expect(byTo(nu.id)).toMatchObject({ kind: 'debt_payment', description: 'Pago Nu' });
    expect(byTo(cetes.id)).toMatchObject({ kind: 'investment' });

    const d = useData.getState().data;
    const b = computeBalances(d.accounts, d.transactions);
    expect(b[bbva.id]).toBe(650000);
    expect(b[cash.id]).toBe(50000);
    expect(b[nu.id]).toBe(-100000);
    expect(b[cetes.id]).toBe(100000);
    const today = todayISO();
    expect(summarizePeriod(d.transactions, [], today, today).spentCents).toBe(0);
    expect(useUI.getState().toasts.at(-1)?.text).toBe('Listo: $1,000 de BBVA a Cetes');

    await undoLast();
    await waitFor(() => txs().length === 2);
  });

  it('no deja mover a la misma cuenta ni montos en cero', async () => {
    const bbva = newAccount({ name: 'BBVA', type: 'debit', openingBalanceCents: 1000 });
    await saveDoc('accounts', bbva);
    await waitFor(() => useData.getState().data.accounts.length === 1);
    await moveMoney({ fromAccountId: bbva.id, toAccountId: bbva.id, amountCents: 500 });
    await moveMoney({ fromAccountId: bbva.id, toAccountId: 'nope', amountCents: 500 });
    await new Promise((r) => setTimeout(r, 50));
    expect(txs()).toHaveLength(0);
  });
});

describe('pareja en este teléfono: un día compartido, otro cada quien', () => {
  beforeEach(async () => {
    await freshApp();
  });

  it('ayer compartieron todo, hoy cada quien lo suyo; se puede deshacer y dejar', async () => {
    const cash = newAccount({ name: 'Efectivo', type: 'cash', openingBalanceCents: 500000 });
    await saveDoc('accounts', cash);
    await createLocalHousehold({
      myName: 'Ale',
      partnerName: 'Sam',
      splitMode: 'equal',
      usualWhose: 'mine',
    });
    await waitFor(() => !!useData.getState().household);
    const h = () => useData.getState().household!;
    expect(h()).toMatchObject({ members: ['local', LOCAL_PARTNER], local: true });
    expect(whoseForDate(h(), todayISO())).toBe('mine');

    // Ayer: el súper lo pagué yo (anotado como mío) y la cena la pagó Sam (de los dos).
    const ayer = addDays(todayISO(), -1);
    await commitEntries(entries('super 1200'), { date: ayer, fallbackAccountId: cash.id });
    await commitEntries(entries('cena 800'), {
      date: ayer,
      space: 'household',
      paidBy: LOCAL_PARTNER,
      fallbackAccountId: cash.id,
    });
    await waitFor(() => txs().length === 2);
    const shared = () => txs().filter((t) => t.space === 'household');
    expect(shared()).toHaveLength(1);

    // "Ese día compartimos todo": el súper pasa a ser de los dos y Sam me debe $200.
    await shareDay(ayer, 'both');
    await waitFor(() => shared().length === 2);
    expect(householdMonth(h(), shared()).settlement).toEqual({
      fromUid: LOCAL_PARTNER,
      toUid: 'local',
      amountCents: 20000,
    });

    // "Cada quien pagó lo suyo": el súper vuelve a ser mío y la cena es de Sam. Nadie debe.
    await shareDay(ayer, 'mine');
    await waitFor(() => shared().length === 1);
    expect(shared()[0]).toMatchObject({
      description: expect.stringMatching(/cena/i),
      sharedFor: LOCAL_PARTNER,
    });
    expect(householdMonth(h(), shared()).settlement).toBeNull();
    await undoLast();
    await waitFor(() => shared().length === 2 && shared().every((t) => !t.sharedFor));

    // Hoy compartimos todo: lo que anoten hoy viene marcado como de los dos.
    await setDayWhose(h(), 'both');
    await waitFor(() => whoseForDate(h(), todayISO()) === 'both');

    // Se guarda en el teléfono: al volver a abrir la app siguen el hogar y sus gastos.
    useData.getState().attach(new LocalBackend());
    await waitFor(() => !!useData.getState().household && shared().length === 2);

    // Dejar el modo pareja: lo de los dos pasa a ser tuyo, sin borrar nada.
    await leaveHousehold(h().id);
    await waitFor(() => !useData.getState().household && txs().length === 2);
    expect(txs().every((t) => t.space === 'personal')).toBe(true);
  });
});

describe('ponte al corriente', () => {
  beforeEach(async () => {
    await freshApp();
    localStorage.clear();
  });

  it('ajusta lo que no cuadra, crea cuentas nuevas y no cuenta como gasto', async () => {
    const cash = newAccount({ name: 'Mi dinero', type: 'cash', openingBalanceCents: 100000 });
    await saveDoc('accounts', cash);
    await waitFor(() => useData.getState().data.accounts.length === 1);
    await commitEntries(entries('tacos 120'));
    await waitFor(() => txs().length === 1);

    const d = () => useData.getState().data;
    const balances = () => computeBalances(d().accounts, d().transactions);
    expect(balances()[cash.id]).toBe(88000);
    // De verdad traes $900 y además tienes una tarjeta donde debes $1,500.
    await saveBalanceCheck({
      updates: [{ account: d().accounts[0]!, balance: balances()[cash.id]!, target: 90000 }],
      created: [{ name: 'Mi tarjeta de crédito', type: 'credit', amountCents: 150000 }],
    });
    await waitFor(() => d().accounts.length === 2 && txs().length === 2);
    expect(availableMoney(d().accounts, balances())).toBe(90000);
    expect(creditOwed(d().accounts, balances())).toBe(150000);
    const today = todayISO();
    expect(summarizePeriod(d().transactions, [], today, today).spentCents).toBe(12000);
    expect(useData.getState().settings.balanceCheckedAt).toBe(today);
  });

  it('pregunta al abrir solo cuando toca y una vez al día', () => {
    const today = todayISO();
    const base = useData.getState().settings;
    expect(autoPromptDue({ ...base, balanceCheckedAt: undefined }, today)).toBe(true);
    expect(autoPromptDue({ ...base, balanceCheckedAt: today }, today)).toBe(false);
    expect(autoPromptDue({ ...base, balanceCheckEvery: 'never' }, today)).toBe(false);
    localStorage.setItem('fina:balance-check-asked', today);
    expect(autoPromptDue({ ...base, balanceCheckedAt: undefined }, today)).toBe(false);
  });
});

describe('varios ingresos', () => {
  beforeEach(async () => {
    await freshApp();
  });

  it('dos sueldos y un negocio: cada depósito se asigna a su fuente', async () => {
    const oxxo = newIncomeSource('salary', { name: 'Sueldo Oxxo', amountCents: 450_000 });
    const cine = newIncomeSource('salary', { name: 'Sueldo Cinépolis', amountCents: 300_000 });
    const tortas = newIncomeSource('business', {
      name: 'Tortas',
      tag: 'tortas',
      amountCents: 600_000,
    });
    await saveIncomeSources([oxxo, cine, tortas]);
    await waitFor(() => useData.getState().profile?.incomeSources?.length === 3);
    expect(useData.getState().profile).toMatchObject({
      payday: { type: 'biweekly' },
      monthlyIncomeCents: 2_100_000,
    });
    await commitEntries(entries('+3000 quincena cinepolis'));
    await commitEntries(entries('vendí 900'));
    await waitFor(() => txs().length === 2);
    expect(txs().find((t) => t.amountCents === 300_000)?.incomeSourceId).toBe(cine.id);
    expect(txs().find((t) => t.amountCents === 90_000)?.incomeSourceId).toBe(tortas.id);
  });
});

describe('servicios que cambian de monto', () => {
  beforeEach(async () => {
    await freshApp();
  });
  it('la luz: se paga con el monto real y el siguiente se estima con el promedio', async () => {
    const rec = RecurringSchema.parse({
      id: 'luz',
      name: 'Luz (CFE)',
      template: {
        kind: 'expense',
        amountCents: 40_000,
        accountId: null,
        categoryId: 'utilities',
        description: 'Luz',
      },
      frequency: 'bimonthly',
      nextDate: todayISO(),
      variable: true,
      history: [30_000, 50_000],
      createdAt: 'x',
    });
    await saveDoc('recurring', rec);
    await waitFor(() => useData.getState().data.recurring.length === 1);
    await payRecurring(useData.getState().data.recurring[0]!, todayISO(), 70_000);
    await waitFor(() => txs().length === 1);
    expect(txs()[0]!.amountCents).toBe(70_000);
    await waitFor(() => useData.getState().data.recurring[0]!.history.length === 3);
    expect(useData.getState().data.recurring[0]!.template.amountCents).toBe(50_000);
  });
});

describe('compras a plazos', () => {
  beforeEach(async () => {
    await freshApp();
  });
  const debts = () => useData.getState().data.debts;

  it('auto a crédito: enganche, "ya lo pagué" (capital + intereses), abono y domiciliado', async () => {
    const cash = newAccount({ name: 'BBVA', type: 'debit', openingBalanceCents: 10_000_000 });
    await saveDoc('accounts', cash);
    await waitFor(() => useData.getState().data.accounts.length === 1);
    const today = todayISO();
    const plan = FinancingPlanSchema.parse({
      item: 'car',
      priceCents: 30_000_000,
      downPaymentCents: 6_000_000,
      financedCents: 24_000_000,
      months: 48,
      annualRate: 0.135,
      ivaOnInterest: true,
      firstPaymentDate: addDays(today, -40),
      payFromAccountId: cash.id,
    });
    await createFinancing({ name: 'Mi auto', plan, recordDownPayment: true });
    await waitFor(() => debts().length === 1 && txs().length === 1);
    expect(txs()[0]).toMatchObject({
      amountCents: 6_000_000,
      categoryId: 'car',
      description: 'Enganche: Mi auto',
    });

    const id = debts()[0]!.id;
    await payFinancing(id);
    await waitFor(() => txs().length === 3);
    const pay = txs().filter((t) => t.description.includes('(1/48)'));
    expect(pay.map((t) => t.categoryId).sort()).toEqual(['car', 'debt_costs']);
    expect(pay.reduce((sum, t) => sum + t.amountCents, 0)).toBe(
      financingStatus(plan, today).rows[0]!.paymentCents,
    );
    expect(debts()[0]!.plan!.paidCount).toBe(1);

    const before = financingStatus(debts()[0]!.plan!, today).interestLeftCents;
    await prepayFinancing(id, 2_000_000, cash.id);
    await waitFor(() => debts()[0]!.plan!.extraPayments.length === 1);
    expect(financingStatus(debts()[0]!.plan!, today).interestLeftCents).toBeLessThan(before);

    // Domiciliado: el pago que ya venció se anota solo.
    await saveDoc('debts', {
      ...debts()[0]!,
      plan: { ...debts()[0]!.plan!, autopay: true },
    } as never);
    await waitFor(() => debts()[0]!.plan!.autopay);
    const n = await processDueFinancing(today);
    expect(n).toBe(1);
    await waitFor(() => debts()[0]!.plan!.paidCount === 2);
  });

  it('compu a meses en la tarjeta: crea el plan de MSI y el enganche', async () => {
    const card = newAccount({ name: 'Nu', type: 'credit' });
    await saveDoc('accounts', card);
    await waitFor(() => useData.getState().data.accounts.length === 1);
    await createCardInstallments({
      name: 'Laptop',
      item: 'computer',
      priceCents: 2_000_000,
      downPaymentCents: 200_000,
      months: 12,
      annualRate: 0,
      cardAccountId: card.id,
      downFromAccountId: null,
    });
    await waitFor(
      () => useData.getState().data.installmentPlans.length === 1 && txs().length === 2,
    );
    expect(useData.getState().data.installmentPlans[0]).toMatchObject({
      months: 12,
      totalCents: 1_800_000,
      accountId: card.id,
    });
  });
});

describe('reiniciar desde cero', () => {
  beforeEach(async () => {
    await freshApp();
    localStorage.clear();
  });

  it('borra tus datos, conserva PIN y apariencia, y guarda una copia de rescate por 7 días', async () => {
    const s = () => useData.getState();
    await s().updateProfile({ name: 'Ana', onboarded: true } as never);
    await s().updateSettings({ theme: 'dark', pinEnabled: true, budgetMethod: 'zero' });
    await commitEntries(entries('galleta 30'));
    await waitFor(() => txs().length === 1);
    localStorage.setItem('fina:lessons', 'captura');

    await resetEverything({ keepRescue: true });
    await waitFor(() => txs().length === 0 && !s().profile?.onboarded);
    expect(s().settings).toMatchObject({
      theme: 'dark',
      pinEnabled: true,
      budgetMethod: 'category',
    });
    expect(localStorage.getItem('fina:lessons')).toBeNull();

    const rescue = await getRescue();
    expect(rescue).not.toBeNull();
    const parsed = parseBackup(JSON.parse(rescue!.json));
    expect(parsed.ok && parsed.backup.data.transactions).toHaveLength(1);
    expect(await getRescue(new Date(Date.now() + 8 * 86_400_000))).toBeNull();
  });

  it('sin copia de rescate si así lo eliges', async () => {
    await commitEntries(entries('uber 85'));
    await waitFor(() => txs().length === 1);
    await resetEverything({ keepRescue: false });
    await waitFor(() => txs().length === 0);
    expect(await getRescue()).toBeNull();
  });

  it('el aviso de seguridad dice desde qué dispositivo', () => {
    const android =
      'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36';
    const iphone =
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
    expect(deviceLabel(android, false)).toBe('Chrome en Android');
    expect(deviceLabel(iphone, false)).toBe('Safari en iPhone');
    expect(deviceLabel(android, true)).toBe('la app de Fina en Android');
  });
});

describe('respaldo y registro de errores', () => {
  it('pide respaldo cada 30 días solo sin cuenta y con datos', () => {
    localStorage.clear();
    expect(backupDue(50, true)).toBe(true);
    expect(backupDue(50, false)).toBe(false);
    expect(backupDue(5, true)).toBe(false);
    markBackupDone();
    expect(backupDue(50, true)).toBe(false);
    expect(backupDue(50, true, Date.now() + 31 * 86_400_000)).toBe(true);
    snoozeBackup(14);
    expect(backupDue(50, true, Date.now() + 31 * 86_400_000)).toBe(true);
    expect(backupDue(50, true, Date.now() + 10 * 86_400_000)).toBe(false);
  });

  it('el registro de errores no guarda datos personales y agrupa repetidos', () => {
    clearErrors();
    expect(sanitize('Falló para ana@correo.com con tarjeta 4111111111111111', 300)).toBe(
      'Falló para [correo] con tarjeta #',
    );
    recordError(new TypeError('x is undefined'));
    recordError(new TypeError('x is undefined'));
    const list = getErrors();
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ message: 'TypeError: x is undefined', count: 2 });
  });
});

describe('Aprende', () => {
  it('todas las guías de las rutas existen y no hay ids repetidos', async () => {
    const { LESSONS } = await import('@/features/academy/lessons');
    const { PATHS } = await import('@/features/academy/guides');
    const ids = LESSONS.map((l) => l.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const p of Object.values(PATHS)) for (const id of p.lessons) expect(ids).toContain(id);
    const { PERSONA_INFO } = await import('@fina/core');
    for (const p of Object.values(PERSONA_INFO))
      for (const id of p.lessons) expect(ids).toContain(id);
  });
});

describe('recordatorios automáticos', () => {
  it('lo que se repite se vuelve recordatorio una sola vez', async () => {
    await freshApp();
    localStorage.removeItem('fina:auto-reminders');
    const { processAutoReminders } = await import('@/lib/autoReminders');
    const today = todayISO();
    for (const days of [62, 32, 2])
      await commitEntries(entries(`netflix 299`), { date: addDays(today, -days) });
    await waitFor(() => txs().length === 3);
    const names = await processAutoReminders(today);
    expect(names).toEqual(['Netflix']);
    await waitFor(() => useData.getState().data.recurring.length === 1);
    const rec = useData.getState().data.recurring[0]!;
    expect(rec).toMatchObject({ frequency: 'monthly', remindDaysBefore: 2 });
    expect(rec.nextDate >= today).toBe(true);
    // Si lo borras, no se vuelve a crear.
    await applyChanges([{ space: 'personal', col: 'recurring', before: rec, after: null }]);
    await waitFor(() => useData.getState().data.recurring.length === 0);
    expect(await processAutoReminders(today)).toEqual([]);
  });
});

describe('ahorro automático', () => {
  beforeEach(async () => {
    await freshApp();
  });

  async function setupSavings() {
    await saveDoc('accounts', newAccount({ name: 'Nómina', type: 'debit' }));
    const savings = newAccount({ name: 'Ahorro', type: 'savings' });
    await saveDoc('accounts', savings);
    await waitFor(() => useData.getState().data.accounts.some((a) => a.id === savings.id));
    return savings;
  }

  it('págate primero: aparta una sola vez y "Deshacer" no lo vuelve a crear', async () => {
    const { processPayFirst } = await import('@/lib/saving');
    const savings = await setupSavings();
    const s = useData.getState();
    await s.updateSettings({
      saving: {
        ...s.settings.saving,
        payFirst: {
          ...s.settings.saving.payFirst,
          enabled: true,
          pct: 10,
          accountId: savings.id,
          goalId: null,
          since: addDays(todayISO(), -1),
        },
      },
    });
    await commitEntries(entries('sueldo 8000'));
    await waitFor(() => txs().some((t) => t.kind === 'income'));
    expect(await processPayFirst()).toBe(1);
    await waitFor(() => txs().some((t) => t.autoSave === 'payfirst'));
    const pf = txs().find((t) => t.autoSave === 'payfirst')!;
    expect(pf).toMatchObject({ kind: 'transfer', amountCents: 80000, toAccountId: savings.id });
    expect(txs().find((t) => t.kind === 'income')?.paidFirst).toBe(true);
    // Otra vez: no se duplica.
    expect(await processPayFirst()).toBe(0);
    await undoLast();
    await waitFor(() => !txs().some((t) => t.autoSave === 'payfirst'));
    expect(await processPayFirst()).toBe(0);
  });

  it('alcancía de redondeo: junta la diferencia y la manda a tu ahorro', async () => {
    const { moveRoundUp } = await import('@/lib/saving');
    const { roundUpStatus } = await import('@fina/core');
    const savings = await setupSavings();
    const s = useData.getState();
    const cfg = {
      ...s.settings.saving.roundUp,
      enabled: true,
      step: 10,
      accountId: savings.id,
      goalId: null,
      since: addDays(todayISO(), -1),
    };
    await s.updateSettings({ saving: { ...s.settings.saving, roundUp: cfg } });
    await commitEntries(entries('café 43, taxi 85.50'));
    await waitFor(() => txs().length === 2);
    expect(roundUpStatus(txs(), cfg).pendingCents).toBe(700 + 450);
    await moveRoundUp();
    await waitFor(() => txs().some((t) => t.autoSave === 'roundup'));
    expect(roundUpStatus(txs(), cfg).pendingCents).toBe(0);
  });

  it('lista de deseos: "ya no lo quiero" se suma a lo que no utilizaste', async () => {
    const { newWish, wishSummary } = await import('@fina/core');
    const { decideWish } = await import('@/features/saving/wishActions');
    const today = todayISO();
    const w = newWish({
      id: 'w1',
      name: 'Tenis',
      priceCents: 180000,
      today: addDays(today, -4),
      waitDays: 3,
    });
    await saveDoc('wishes', w);
    await waitFor(() => useData.getState().data.wishes.length === 1);
    expect(wishSummary(useData.getState().data.wishes, today).ready).toHaveLength(1);
    await decideWish(w, 'skipped');
    await waitFor(() => useData.getState().data.wishes[0]?.status === 'skipped');
    expect(wishSummary(useData.getState().data.wishes, today).notSpentCents).toBe(180000);
  });
});

describe('control: garantías, etiquetas y cobros raros', () => {
  beforeEach(async () => {
    await freshApp();
  });

  it('foto del ticket y garantía: la foto se queda en este teléfono', async () => {
    const { saveLocalFile, getLocalFile, clearLocalFiles } = await import('@/lib/files');
    const { warrantyEndDate, warrantyStatus } = await import('@fina/core');
    const ref = await saveLocalFile(new Blob(['foto'], { type: 'image/png' }));
    expect(ref).toMatch(/^local:/);
    await commitEntries(entries('licuadora 1899'));
    await waitFor(() => txs().length === 1);
    const t = txs()[0]!;
    const until = warrantyEndDate(t.date, 12);
    await saveDoc('transactions', { ...t, attachments: [ref], warrantyUntil: until });
    await waitFor(() => txs()[0]?.warrantyUntil === until);
    expect(txs()[0]!.attachments).toEqual([ref]);
    expect(warrantyStatus(until, todayISO()).expired).toBe(false);
    const blob = await getLocalFile(ref);
    expect(blob?.type).toBe('image/png');
    expect(await blob?.text()).toBe('foto');
    await clearLocalFiles();
    expect(await getLocalFile(ref)).toBeNull();
  });

  it('"gasolina 500 #coche" se suma en Por persona o cosa', async () => {
    const { tagSummaries } = await import('@fina/core');
    await commitEntries(
      entries('gasolina 500 #coche\ncroquetas 300 #firulais\ngasolina 450 #coche'),
    );
    await waitFor(() => txs().length === 3);
    const s = tagSummaries(txs(), todayISO());
    expect(s[0]).toMatchObject({ tag: 'coche', monthCents: 95000, count: 2 });
    expect(s[1]).toMatchObject({ tag: 'firulais', monthCents: 30000 });
  });

  it('"Sí lo reconozco" esconde el aviso y se puede deshacer', async () => {
    const { useChargesOk } = await import('@/lib/charges');
    useChargesOk.getState().ok('tiny:abc');
    expect(JSON.parse(localStorage.getItem('fina:charges-ok') ?? '[]')).toContain('tiny:abc');
    useChargesOk.getState().undo('tiny:abc');
    expect(useChargesOk.getState().ids).not.toContain('tiny:abc');
  });

  it('ver por quincena se guarda en tus ajustes', async () => {
    expect(useData.getState().settings.periodView).toBe('month');
    await useData.getState().updateSettings({ periodView: 'quincena' });
    expect(useData.getState().settings.periodView).toBe('quincena');
  });
});

describe('Inicio a tu gusto, modo sencillo y widget', () => {
  beforeEach(async () => {
    await freshApp();
  });

  it('el orden y lo escondido de Inicio se guardan en tus ajustes', async () => {
    const { homeSections, moveHomeSection, toggleHomeSection } = await import('@fina/core');
    let home = useData.getState().settings.home;
    home = moveHomeSection(home, 'recent', -1);
    home = toggleHomeSection(home, 'ant', false);
    await useData.getState().updateSettings({ home, simpleMode: true });
    const s = useData.getState().settings;
    expect(s.simpleMode).toBe(true);
    const list = homeSections(s.home);
    expect(list.findIndex((x) => x.id === 'recent') + 1).toBe(
      list.findIndex((x) => x.id === 'ant'),
    );
    expect(list.find((x) => x.id === 'ant')?.hidden).toBe(true);
    expect(list.find((x) => x.id === 'numbers')?.hidden).toBe(false);
  });

  it('el widget dice cuánto tienes disponible hoy y respeta "ocultar montos"', async () => {
    const { widgetContent } = await import('@/lib/widget');
    const { formatMoney } = await import('@fina/core');
    const base = {
      hasAccounts: true,
      available: 500000,
      nextPayday: '2026-12-15',
      nextIncome: null,
      incomeSourcesCount: 0,
      safe: { perDayCents: 45000 },
      today: '2026-12-08',
    } as unknown as Parameters<typeof widgetContent>[0];
    const c = widgetContent(base, { privacy: false });
    expect(c).toEqual({
      title: 'Disponible hoy',
      amount: formatMoney(45000),
      subtitle: 'hasta tu pago del 15',
    });
    expect(widgetContent(base, { privacy: true }).amount).toBe('$ ••••');
    expect(widgetContent({ ...base, available: -100 }, { privacy: false }).title).toBe('Tienes');
    expect(widgetContent({ ...base, hasAccounts: false }, { privacy: false }).title).toBe('Fina');
  });
});

describe('recibo de nómina', () => {
  beforeEach(async () => {
    await freshApp();
  });

  const xmlFor = async (date: string, uuid = 'a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d') => {
    const { default: raw } =
      await import('../../../../packages/core/test-fixtures/nomina-cfdi40.xml?raw');
    return raw.replaceAll('2026-11-30', date).replace(/UUID="[^"]+"/, `UUID="${uuid}"`);
  };

  it('se junta con el depósito que ya anotaste y no se repite', async () => {
    const { importPayslips } = await import('@/lib/payroll');
    await commitEntries(entries('me pagaron 8087.55'));
    await waitFor(() => txs().length === 1);
    const r = await importPayslips([await xmlFor(todayISO())]);
    expect(r).toMatchObject({ repeated: 0, notPayroll: 0, createdDeposits: 0, mismatched: [] });
    await waitFor(() => useData.getState().data.payslips.length === 1);
    expect(useData.getState().data.payslips[0]!.txId).toBe(txs()[0]!.id);
    const again = await importPayslips([await xmlFor(todayISO()), '<cfdi:Comprobante Total="5"/>']);
    expect(again).toMatchObject({ repeated: 1, notPayroll: 1 });
    expect(txs()).toHaveLength(1);
  });

  it('si anotaste otro monto, se puede usar el del recibo', async () => {
    const { importPayslips, fixDepositAmount } = await import('@/lib/payroll');
    await commitEntries(entries('me pagaron 8100'));
    await waitFor(() => txs().length === 1);
    const r = await importPayslips([await xmlFor(todayISO())]);
    expect(r.mismatched).toHaveLength(1);
    await fixDepositAmount(txs()[0]!, r.mismatched[0]!.payslip.netCents);
    await waitFor(() => txs()[0]?.amountCents === 808755);
  });

  it('sin depósito: anota el ingreso; un recibo viejo no cambia tu saldo', async () => {
    const { importPayslips } = await import('@/lib/payroll');
    const r = await importPayslips([
      await xmlFor(todayISO()),
      await xmlFor('2025-06-15', '11111111-2222-4333-8444-555555555555'),
    ]);
    expect(r).toMatchObject({ createdDeposits: 1, oldOnes: 1 });
    await waitFor(() => txs().length === 1);
    expect(txs()[0]).toMatchObject({
      kind: 'income',
      amountCents: 808755,
      categoryId: 'salary',
      description: 'Sueldo',
    });
    expect(useData.getState().data.payslips).toHaveLength(2);
  });
});

describe('avisos de Inicio', () => {
  it('ocultar un aviso 7 días, deshacer y que vuelva solo', async () => {
    const { useHiddenInsights, visibleInsights, HIDE_DAYS } =
      await import('@/features/home/hiddenInsights');
    const today = '2026-12-10';
    const list = [
      {
        id: 'over-income',
        tone: 'bad' as const,
        emoji: '🚨',
        title: 'Utilizas más de lo que te entra',
      },
      { id: 'subs', tone: 'info' as const, emoji: '🔁', title: 'Tus suscripciones' },
    ];
    const store = useHiddenInsights.getState();
    store.hide('subs', addDays(today, HIDE_DAYS), today);
    let hidden = useHiddenInsights.getState().hidden;
    expect(visibleInsights(list, hidden, today).map((i) => i.id)).toEqual(['over-income']);
    expect(visibleInsights(list, hidden, addDays(today, 6)).map((i) => i.id)).toEqual([
      'over-income',
    ]);
    // Al séptimo día vuelve a aparecer.
    expect(visibleInsights(list, hidden, addDays(today, 7))).toHaveLength(2);
    expect(JSON.parse(localStorage.getItem('fina:insights-hidden') ?? '{}')).toEqual({
      subs: '2026-12-17',
    });
    store.unhide('subs');
    hidden = useHiddenInsights.getState().hidden;
    expect(visibleInsights(list, hidden, today)).toHaveLength(2);
    // Los que ya vencieron se limpian al ocultar otro.
    store.hide('old', '2026-12-01', today);
    store.hide('subs', '2026-12-17', today);
    expect(Object.keys(useHiddenInsights.getState().hidden)).toEqual(['subs']);
  });
});

describe('reparte tu quincena', () => {
  beforeEach(async () => {
    await freshApp();
  });

  async function setup() {
    const payroll = newAccount({ name: 'Nómina', type: 'debit' });
    const card = newAccount({ name: 'Nu', type: 'credit' });
    await saveDoc('accounts', payroll);
    await saveDoc('accounts', card);
    const onix = {
      id: 'g-onix',
      name: 'Onix',
      emoji: 'i:car',
      targetCents: 0,
      savedCents: 0,
      accountId: null,
      type: 'normal' as const,
      createdAt: '2026-01-01',
      archived: false,
    };
    await saveDoc('goals', onix);
    await waitFor(
      () =>
        useData.getState().data.accounts.length === 2 && useData.getState().data.goals.length === 1,
    );
    return { payroll, card };
  }

  const goal = () => useData.getState().data.goals.find((g) => g.id === 'g-onix')!;
  const line = (p: Partial<DraftLine> & Pick<DraftLine, 'name' | 'kind'>): DraftLine => ({
    key: p.name,
    amountCents: 0,
    categoryId: null,
    accountId: null,
    goalId: null,
    ...p,
  });

  it('ahorro, lo de mamá, abono a la tarjeta y lo que sobra; se puede deshacer o borrar', async () => {
    const { commitPaySplit, deletePaySplit } = await import('@/lib/paysplit');
    const { payroll, card } = await setup();
    await commitEntries(entries('me pagaron 14500'));
    await waitFor(() => txs().length === 1);
    const income = txs()[0]!;
    const lines = [
      line({
        name: 'Ahorro',
        kind: 'save',
        amountCents: 145000,
        accountId: null,
        goalId: 'g-onix',
      }),
      line({
        name: 'Lo de mi mamá',
        kind: 'give',
        amountCents: 150000,
        categoryId: 'family_support',
      }),
      line({ name: 'Gastos de la quincena', kind: 'spend', rest: true }),
      line({ name: 'Abono a la tarjeta', kind: 'card', amountCents: 200000, accountId: card.id }),
      // Un "otro" de esta vez para el mismo carro: se suma a la meta.
      line({ name: 'Servicio del carro', kind: 'save', amountCents: 50000, goalId: 'g-onix' }),
      line({ name: 'Viajes', kind: 'save', amountCents: 80000, off: true }),
    ];
    const split = await commitPaySplit({
      lines,
      incomeCents: 1450000,
      incomeTxId: income.id,
      fromAccountId: payroll.id,
    });
    await waitFor(() => txs().length === 5 && useData.getState().data.paySplits.length === 1);
    expect(goal().savedCents).toBe(195000);
    expect(split.lines.map((l) => [l.name, l.amountCents])).toEqual([
      ['Ahorro', 145000],
      ['Lo de mi mamá', 150000],
      ['Gastos de la quincena', 905000],
      ['Abono a la tarjeta', 200000],
      ['Servicio del carro', 50000],
    ]);
    const mom = txs().find((t) => t.kind === 'expense')!;
    expect(mom).toMatchObject({
      amountCents: 150000,
      categoryId: 'family_support',
      tags: ['mamá'],
      paySplitId: split.id,
    });
    expect(useData.getState().data.categories.some((c) => c.id === 'family_support')).toBe(true);
    expect(txs().find((t) => t.kind === 'debt_payment')).toMatchObject({
      accountId: payroll.id,
      toAccountId: card.id,
      amountCents: 200000,
    });
    expect(txs().filter((t) => t.autoSave === 'paysplit')).toHaveLength(2);
    // Deshacer: todo regresa como estaba.
    await undoLast();
    await waitFor(() => txs().length === 1 && useData.getState().data.paySplits.length === 0);
    await waitFor(() => goal().savedCents === 0);
    // Repartir otra vez y luego borrar el reparto: solo queda el ingreso.
    const again = await commitPaySplit({
      lines,
      incomeCents: 1450000,
      incomeTxId: income.id,
      fromAccountId: payroll.id,
    });
    await waitFor(() => txs().length === 5 && goal().savedCents === 195000);
    await deletePaySplit(again.id);
    await waitFor(() => txs().length === 1 && useData.getState().data.paySplits.length === 0);
    await waitFor(() => goal().savedCents === 0);
    expect(txs()[0]!.id).toBe(income.id);
  });

  it('los datos de ejemplo traen un reparto y al borrarlos se quita', async () => {
    const { loadDemoData, clearDemoData } = await import('@/lib/actions');
    await loadDemoData();
    await waitFor(() => (useData.getState().data.paySplits.length ?? 0) > 3);
    expect(useData.getState().settings.paySplit?.demo).toBe(true);
    expect(useData.getState().settings.paySplit?.items.map((i) => i.name)).toContain(
      'Para mi mamá',
    );
    await clearDemoData();
    await waitFor(() => useData.getState().data.paySplits.length === 0);
    expect(useData.getState().settings.paySplit?.items).toEqual([]);
    // Tampoco se queda el ingreso inventado.
    expect(useData.getState().profile?.monthlyIncomeCents).not.toBe(2900000);
  });
});

describe('¿quién debe qué?', () => {
  const txs = () => useData.getState().data.transactions;
  it('repartir, abonar, cambiar partes, cuadrar con el banco y quitar', async () => {
    const { saveTransaction } = await import('@/lib/actions');
    const { addPotCharge, addPotPayment, deletePot, matchBank, newMember, savePot } =
      await import('@/lib/cardpots');
    const card = newAccount({ name: 'Azul', type: 'credit', openingBalanceCents: -100000 });
    await saveDoc('accounts', card);
    const me = newMember('Ale', { isMe: true });
    const sam = newMember('Sam');
    const pot: CardPot = {
      id: 'pot-1',
      name: 'Viaje',
      kind: 'project',
      accountId: card.id,
      openingCents: 0,
      members: [me, sam],
      archived: false,
      createdAt: new Date().toISOString(),
    };
    await savePot(pot);
    await addPotCharge({
      pot,
      cardId: card.id,
      amountCents: 90000,
      description: 'Vuelo',
      categoryId: 'travel',
      date: '2026-12-01',
    });
    const flight = () => txs().find((t) => t.description === 'Vuelo')!;
    await waitFor(() => !!flight());
    expect(flight().myShareCents).toBe(45000);

    // Si a Sam le toca el doble, tu parte de cada compra se recalcula.
    const two = { ...pot, members: [me, { ...sam, weight: 2 }] };
    await savePot(two);
    await waitFor(() => flight().myShareCents === 30000);
    // Y también si corriges el monto.
    await saveTransaction({ ...flight(), amountCents: 60000 });
    await waitFor(() => flight().myShareCents === 20000);

    await addPotPayment({
      pot: two,
      member: sam,
      cardId: card.id,
      amountCents: 40000,
      date: '2026-12-02',
    });
    await waitFor(() => txs().some((t) => t.cardPotMemberId === sam.id));
    const s = useData.getState().data;
    const o = cardPotsOverview({
      accounts: s.accounts,
      balances: computeBalances(s.accounts, s.transactions),
      pots: s.cardPots,
      transactions: s.transactions,
    });
    const c = o.cards.find((x) => x.account.id === card.id)!;
    expect(c.owedCents).toBe(120000);
    expect(c.restCents).toBe(100000);
    expect(o.pots[0]!.members.map((m) => m.owesCents)).toEqual([20000, 0]);

    await matchBank(card.id, 125000, -120000);
    await waitFor(() =>
      txs().some((t) => t.categoryId === 'adjustment' && t.accountId === card.id),
    );
    const after = useData.getState().data;
    expect(computeBalances(after.accounts, after.transactions)[card.id]).toBe(-125000);

    await deletePot(two);
    await waitFor(() => !flight().cardPotId && useData.getState().data.cardPots.length === 0);
    expect(flight().myShareCents).toBeUndefined();
  });
});

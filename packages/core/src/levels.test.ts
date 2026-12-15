import { describe, expect, it } from 'vitest';
import {
  BudgetSchema,
  FEATURES,
  LEVEL_DETAILS,
  SPLIT_PRESETS,
  SettingsSchema,
  buildDefaultCategories,
  featureOn,
  featuresOfLevel,
  overrideSummary,
  presetGroups,
  splitAmounts,
  splitBudget,
  splitGroupsOf,
  splitLabel,
  splitProblem,
  splitTitle,
  withOverride,
  type FeatureId,
  type SplitGroup,
} from './index';

describe('funciones a tu gusto', () => {
  it('el nivel es el punto de partida y lo que eliges gana', () => {
    expect(featureOn('basic', 'budgets')).toBe(false);
    expect(featureOn('basic', 'budgets', { budgets: true })).toBe(true);
    expect(featureOn('expert', 'tandas', { tandas: false })).toBe(false);
    // Anotar siempre está prendido.
    expect(featureOn('basic', 'quickCapture', { quickCapture: false })).toBe(true);
  });

  it('si el cambio queda igual que el nivel, se borra', () => {
    let o = withOverride('basic', {}, 'budgets', true);
    expect(o).toEqual({ budgets: true });
    o = withOverride('basic', o, 'budgets', false);
    expect(o).toEqual({});
    o = withOverride('organized', {}, 'reports', false);
    expect(overrideSummary('organized', o)).toEqual({ added: [], removed: ['reports'] });
    expect(overrideSummary('basic', { budgets: true, goals: true }).added).toEqual([
      'budgets',
      'goals',
    ]);
  });

  it('cada función tiene explicación y cada nivel su detalle', () => {
    const all = Object.keys(FEATURES) as FeatureId[];
    const byLevel = [
      ...featuresOfLevel('basic'),
      ...featuresOfLevel('organized'),
      ...featuresOfLevel('expert'),
    ];
    expect(byLevel.sort()).toEqual([...all].sort());
    for (const l of ['basic', 'organized', 'expert'] as const) {
      expect(LEVEL_DETAILS[l].youGet.length).toBeGreaterThan(2);
      expect(LEVEL_DETAILS[l].examples.length).toBeGreaterThan(0);
    }
  });
});

describe('formas de repartir', () => {
  it('los ajustes viejos con 50/30/20 pasan a "por porcentajes" sin perder nada', () => {
    const s = SettingsSchema.parse({ budgetMethod: '503020' });
    expect(s.budgetMethod).toBe('split');
    expect(s.featureOverrides).toEqual({});
    expect(splitLabel(s.budgetSplit)).toBe('50/30/20');
    const b = BudgetSchema.parse({ id: '2026-01', method: '503020', incomeCents: 100 });
    expect(b.method).toBe('split');
  });

  it('todos los repartos listos suman 100 %', () => {
    for (const p of SPLIT_PRESETS) {
      expect(splitProblem(presetGroups(p.id))).toBeNull();
    }
  });

  it('avisa cuando tu reparto no suma 100 %', () => {
    const g: SplitGroup[] = [
      { id: 'a', label: 'Casa', pct: 60, kind: 'needs', categoryIds: [] },
      { id: 'b', label: 'Ahorro', pct: 30, kind: 'savings', categoryIds: [] },
    ];
    expect(splitProblem(g)).toMatch(/falta repartir 10 %/);
    g[1]!.pct = 50;
    expect(splitProblem(g)).toMatch(/pasaste por 10 %/);
    g[1]!.pct = 40;
    expect(splitProblem(g)).toBeNull();
    g[0]!.label = ' ';
    expect(splitProblem(g)).toMatch(/nombre/);
  });

  it('nombre y montos de ejemplo', () => {
    expect(splitTitle(undefined)).toBe('50/30/20 · La clásica');
    expect(splitTitle({ preset: '80-20', groups: presetGroups('80-20') })).toBe(
      '80/20 · Págate primero',
    );
    const mine = presetGroups('50-30-20').map((g, i) => ({ ...g, pct: [45, 35, 20][i]! }));
    expect(splitTitle({ preset: 'custom', groups: mine })).toBe('Tu reparto 45/35/20');
    expect(splitAmounts(presetGroups('70-20-10'), 1000000).map((a) => a.cents)).toEqual([
      700000, 200000, 100000,
    ]);
    // El redondeo nunca pierde centavos.
    const odd = splitAmounts(presetGroups('50-30-20'), 333);
    expect(odd.reduce((s, a) => s + a.cents, 0)).toBe(333);
  });

  it('70/20/10: necesidades y gustos van juntos en "Para vivir"', () => {
    const cats = buildDefaultCategories();
    const r = splitBudget(
      1000000,
      { housing: 400000, food: 200000, adjustment: 50000 },
      cats,
      presetGroups('70-20-10'),
      { savedCents: 150000, debtPaidCents: 100000 },
    );
    const by = Object.fromEntries(r.groups.map((g) => [g.id, g]));
    expect(by.live!.actualCents).toBe(600000);
    expect(by.live!.status).toBe('warn'); // 86 % de lo que le toca
    expect(by.savings!.actualCents).toBe(150000);
    expect(by.savings!.status).toBe('warn');
    expect(by.debts!.actualCents).toBe(100000);
    expect(by.debts!.status).toBe('ok');
  });

  it('tus categorías van al grupo que tú digas', () => {
    const cats = buildDefaultCategories();
    const groups = presetGroups('50-30-20');
    groups[0]!.categoryIds = ['food'];
    const r = splitBudget(1000000, { food: 300000 }, cats, groups);
    expect(r.groups[0]!.actualCents).toBe(300000);
    expect(r.groups[1]!.actualCents).toBe(0);
  });

  it('págate primero: si no apartaste, avisa; lo demás es libre', () => {
    const r = splitBudget(
      1000000,
      { housing: 500000, food: 200000 },
      buildDefaultCategories(),
      splitGroupsOf({ preset: '80-20', groups: presetGroups('80-20') }),
    );
    expect(r.groups[0]!.status).toBe('over');
    expect(r.groups[1]!.actualCents).toBe(700000);
    expect(r.groups[1]!.leftCents).toBe(100000);
  });
});

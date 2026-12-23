import { useEffect } from 'react';
import { useLocation } from 'react-router';
import {
  SPLIT_PRESETS,
  featureOn,
  presetGroups,
  splitGroupsOf,
  withOverride,
  type BudgetMethod,
  type BudgetSplit,
} from '@fina/core';
import { useData } from '@/stores/data';
import { setBudgetMethod } from '@/lib/actions';

/** Cuál forma de repartir usas: 'category', 'zero', un reparto listo ('50-30-20'…) o 'custom'. */
export function useCurrentSplitChoice(): string {
  const settings = useData((s) => s.settings);
  if (settings.budgetMethod !== 'split') return settings.budgetMethod;
  const groups = splitGroupsOf(settings.budgetSplit);
  const preset = SPLIT_PRESETS.find((p) => p.id === (settings.budgetSplit?.preset ?? '50-30-20'));
  const same =
    preset &&
    preset.groups.length === groups.length &&
    preset.groups.every((g, i) => g.pct === groups[i]!.pct && g.label === groups[i]!.label);
  return same ? preset.id : 'custom';
}

/**
 * Elegir forma de repartir: guarda el método y, si hace falta, prende
 * Presupuesto (y base cero) aunque no sean de tu nivel.
 */
export function useChooseBudgetMethod() {
  const level = useData((s) => s.profile?.level ?? 'basic');
  const settings = useData((s) => s.settings);
  return async (choice: BudgetMethod | string) => {
    let overrides = settings.featureOverrides;
    if (!featureOn(level, 'budgets', overrides))
      overrides = withOverride(level, overrides, 'budgets', true);
    if (choice === 'category' || choice === 'zero') {
      if (choice === 'zero' && !featureOn(level, 'zeroBudget', overrides))
        overrides = withOverride(level, overrides, 'zeroBudget', true);
      await setBudgetMethod({ budgetMethod: choice, featureOverrides: overrides });
      return;
    }
    const split: BudgetSplit | undefined =
      choice === 'split' || choice === 'custom'
        ? settings.budgetSplit
        : { preset: choice, groups: presetGroups(choice) };
    await setBudgetMethod({ budgetMethod: 'split', budgetSplit: split, featureOverrides: overrides });
  };
}

/** Lleva la vista a la sección del #ancla (p. ej. /niveles#repartir). */
export function useScrollToHash() {
  const { hash } = useLocation();
  useEffect(() => {
    if (!hash) return;
    const t = setTimeout(
      () => document.getElementById(hash.slice(1))?.scrollIntoView({ block: 'start' }),
      60,
    );
    return () => clearTimeout(t);
  }, [hash]);
}

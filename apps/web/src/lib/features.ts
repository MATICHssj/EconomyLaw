import { useCallback } from 'react';
import { featureOn, type FeatureId } from '@fina/core';
import { useData } from '@/stores/data';

/**
 * ¿Está prendida una función? Tu nivel es el punto de partida y lo que
 * prendes o apagas en Ajustes → "Funciones a tu gusto" gana.
 */
export function useFeatures(): (feature: FeatureId) => boolean {
  const level = useData((s) => s.profile?.level ?? 'basic');
  const overrides = useData((s) => s.settings.featureOverrides);
  return useCallback((feature: FeatureId) => featureOn(level, feature, overrides), [level, overrides]);
}

export function useFeature(feature: FeatureId): boolean {
  return useFeatures()(feature);
}

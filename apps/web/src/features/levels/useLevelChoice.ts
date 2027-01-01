import {
  DIFFERENT_LEVEL,
  LEVEL_INFO,
  LEVELS,
  isDifferent,
  levelPatch,
  type Level,
} from '@fina/core';
import { useData } from '@/stores/data';

export type LevelChoice = Level | 'different';

export const LEVEL_CHOICES: LevelChoice[] = [...LEVELS, 'different'];

export const levelInfo = (l: LevelChoice) => (l === 'different' ? DIFFERENT_LEVEL : LEVEL_INFO[l]);

/** Tu nivel, contando "Diferente" (Experto acomodado como un Excel). */
export function useLevelChoice(): LevelChoice {
  const level = useData((s) => s.profile?.level ?? 'basic');
  const style = useData((s) => s.settings.style);
  return isDifferent(level, style) ? 'different' : level;
}

export async function chooseLevel(choice: LevelChoice) {
  const { settings, updateProfile, updateSettings } = useData.getState();
  const next = levelPatch(choice, settings);
  await updateProfile({ level: next.level });
  if (next.settings) await updateSettings(next.settings);
}

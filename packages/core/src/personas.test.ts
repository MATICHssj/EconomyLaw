import { describe, expect, it } from 'vitest';
import { buildDefaultCategories } from './categories';
import { PERSONA_INFO, PERSONAS, missingPersonaCategories, untilNextMoney } from './personas';
import { ProfileSchema } from './schemas';

describe('tipos de persona', () => {
  it('cada tipo tiene preguntas, ejemplos y lecciones', () => {
    for (const p of PERSONAS) {
      const info = PERSONA_INFO[p];
      expect(info.label).toBeTruthy();
      expect(info.examples.length).toBeGreaterThanOrEqual(4);
      expect(info.lessons.length).toBeGreaterThan(0);
      expect(ProfileSchema.parse({ createdAt: 'x', persona: p }).persona).toBe(p);
    }
  });

  it('a un estudiante se le agregan beca, útiles y lonche (una sola vez)', () => {
    const base = buildDefaultCategories().map((c) => c.id);
    const extra = missingPersonaCategories('student', base);
    expect(extra.map((c) => c.id)).toEqual(['allowance', 'scholarship', 'school_supplies', 'school_food']);
    expect(extra.find((c) => c.id === 'school_supplies')?.parentId).toBe('education');
    expect(missingPersonaCategories('student', [...base, ...extra.map((c) => c.id)])).toEqual([]);
    expect(missingPersonaCategories('employee', base)).toEqual([]);
    expect(missingPersonaCategories(undefined, base)).toEqual([]);
  });

  it('habla como cada quien del próximo dinero', () => {
    expect(untilNextMoney('employee', '2026-12-15', { type: 'biweekly', days: [15, 30] })).toBe('hasta tu pago del 15');
    expect(untilNextMoney('student', '2026-12-07', { type: 'weekly', days: [1] })).toBe('hasta que te vuelvan a dar el lunes');
    expect(untilNextMoney('retired', '2027-01-01', { type: 'monthly', days: [1] })).toBe('hasta tu próxima pensión del 1');
    expect(untilNextMoney(undefined, '2026-12-30')).toBe('hasta tu pago del 30');
  });
});

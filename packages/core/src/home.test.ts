import { describe, expect, it } from 'vitest';
import { HOME_SECTIONS, homeSections, moveHomeSection, SettingsSchema, toggleHomeSection } from './index';

describe('Inicio a tu gusto', () => {
  it('por defecto: todas en su orden y visibles', () => {
    const s = SettingsSchema.parse({});
    expect(s.home).toEqual({ order: [], hidden: [] });
    expect(s.simpleMode).toBe(false);
    expect(homeSections(s.home).map((x) => x.id)).toEqual([...HOME_SECTIONS]);
    expect(homeSections(s.home).every((x) => !x.hidden)).toBe(true);
  });
  it('mover arriba y abajo, y no salirse de la lista', () => {
    let l = moveHomeSection(undefined, 'recent', -1);
    expect(l.order.indexOf('recent')).toBe(HOME_SECTIONS.indexOf('ant'));
    l = moveHomeSection(l, 'numbers', -1);
    expect(l.order[0]).toBe('numbers');
    l = moveHomeSection(l, 'assistant', 1);
    expect(l.order.at(-1)).toBe('assistant');
  });
  it('ocultar, pero nunca tu dinero ni la barra para anotar', () => {
    let l = toggleHomeSection(undefined, 'ant', false);
    l = toggleHomeSection(l, 'numbers', false);
    const s = homeSections(l);
    expect(s.find((x) => x.id === 'ant')!.hidden).toBe(true);
    expect(s.find((x) => x.id === 'numbers')!.hidden).toBe(false);
    expect(homeSections(toggleHomeSection(l, 'ant', true)).find((x) => x.id === 'ant')!.hidden).toBe(false);
  });
  it('lo guardado con secciones viejas o nuevas se acomoda solo', () => {
    // Un orden guardado antes de que existiera "savings" y con un id que ya no existe.
    const s = homeSections({ order: ['recent', 'numbers', 'capture', 'viejo', 'recent'], hidden: ['viejo'] });
    expect(s.map((x) => x.id)).toHaveLength(HOME_SECTIONS.length);
    expect(s[0]!.id).toBe('recent');
    expect(s.map((x) => x.id).indexOf('savings')).toBe(s.map((x) => x.id).indexOf('capture') + 1);
  });
});

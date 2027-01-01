import { describe, expect, it } from 'vitest';
import { HOME_SECTIONS, homeSections, moveHomeSection, moveVisibleHomeSection, placeHomeFirst, SettingsSchema, toggleHomeSection } from './index';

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
    expect(s.map((x) => x.id).indexOf('savings')).toBe(s.map((x) => x.id).indexOf('capture') + 3);
  });
});

describe('lo que personalizas va primero', () => {
  it('pone una sección hasta arriba y la muestra si estaba oculta', () => {
    const next = placeHomeFirst({ order: [], hidden: ['sheets', 'ant'] }, 'sheets');
    expect(homeSections(next)[0]).toEqual({ id: 'sheets', hidden: false });
    expect(next.hidden).toEqual(['ant']);
  });

  it('al mover se brinca las ocultas', () => {
    const base = { order: [], hidden: ['shortcuts', 'metrics'] };
    const seen = (l: { order: string[]; hidden: string[] }) => homeSections(l).filter((x) => !x.hidden).map((x) => x.id);
    expect(seen(base).slice(0, 3)).toEqual(['numbers', 'capture', 'savings']);
    expect(seen(moveVisibleHomeSection(base, 'savings', -1)).slice(0, 3)).toEqual(['numbers', 'savings', 'capture']);
    expect(seen(moveVisibleHomeSection(base, 'capture', 1)).slice(0, 3)).toEqual(['numbers', 'savings', 'capture']);
    expect(seen(moveVisibleHomeSection(base, 'numbers', -1))).toEqual(seen(base));
  });
});

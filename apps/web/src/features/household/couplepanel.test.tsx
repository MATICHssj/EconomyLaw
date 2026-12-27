import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it } from 'vitest';
import { MemberSummarySchema, monthKey, todayISO, type Household } from '@fina/core';
import { DEFAULT_SETTINGS, useData } from '@/stores/data';
import { useSession } from '@/stores/session';
import { CouplePanel } from './CouplePage';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const at = '2026-12-01T00:00:00.000Z';
const household: Household = {
  id: 'h',
  name: 'Casa',
  members: ['ale', 'sam'],
  memberNames: { ale: 'Ale', sam: 'Sam' },
  splitMode: 'equal',
  weights: {},
  fundTargets: {},
  createdBy: 'ale',
  createdAt: at,
};
let root: Root | null = null;
function show(state: Partial<ReturnType<typeof useData.getState>>) {
  useSession.setState({ user: { uid: 'ale' } as never });
  useData.setState({ household, settings: DEFAULT_SETTINGS, summaries: [], ...state });
  const el = document.createElement('div');
  root = createRoot(el);
  act(() =>
    root!.render(
      <MemoryRouter>
        <CouplePanel />
      </MemoryRouter>,
    ),
  );
  return el;
}
afterEach(() => {
  act(() => root?.unmount());
  useSession.setState({ user: null });
  useData.setState({ household: null, summaries: null });
});

describe('panel Pareja con dos cuentas', () => {
  it('sin permiso de tu pareja dice "sin datos", no $0, y lo tuyo empieza sin compartir', () => {
    const el = show({});
    expect(el.textContent).toContain('sin datos');
    expect(el.textContent).toContain('Sam no comparte ese total');
    expect(el.textContent).toContain('Qué ve Sam de lo tuyo');
    const toggles = [...el.querySelectorAll('[role="switch"]')];
    expect(toggles).toHaveLength(4);
    expect(toggles.every((t) => t.getAttribute('aria-checked') === 'false')).toBe(true);
  });
  it('suma lo que comparte tu pareja y muestra sus tarjetas', () => {
    const el = show({
      summaries: [
        MemberSummarySchema.parse({
          uid: 'sam',
          updatedAt: at,
          months: {
            [monthKey(todayISO())]: {
              sam: { earnedCents: 1234500, spentCents: 100, paidCents: 100 },
            },
          },
          now: { sam: { haveCents: 0, investedCents: 0, cardsCents: 432100 } },
          cards: [{ name: 'Azul', owedCents: 432100 }],
          shares: ['earned', 'spent', 'have', 'cards'],
        }),
      ],
    });
    expect(el.textContent).toContain('$12,345');
    expect(el.textContent).toContain('Tarjetas de Sam');
    expect(el.textContent).toContain('Azul$4,321');
    expect(el.textContent).not.toContain('sin datos');
  });
  it('si tu pareja aún no se une, invita', () => {
    const el = show({ household: { ...household, members: ['ale'] } });
    expect(el.textContent).toContain('Falta que se una tu pareja');
  });
});

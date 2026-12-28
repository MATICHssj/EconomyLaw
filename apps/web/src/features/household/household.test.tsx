import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { householdMonth, type Household, type Transaction } from '@fina/core';
import { HouseholdSummary, MODES, MoneyArrangement } from './MoneyArrangement';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const now = '2026-11-01T00:00:00.000Z';
const tx = (p: Partial<Transaction>): Transaction => ({
  id: Math.random().toString(36).slice(2),
  kind: 'expense',
  amountCents: 10000,
  amountMxnCents: 10000,
  currency: 'MXN',
  accountId: null,
  categoryId: 'groceries',
  tags: [],
  description: 'Súper',
  date: '2026-11-05',
  createdAt: now,
  updatedAt: now,
  source: 'app',
  status: 'cleared',
  reconciled: false,
  attachments: [],
  ...p,
});

function render(ui: React.ReactNode): string {
  const el = document.createElement('div');
  const root = createRoot(el);
  act(() => root.render(<MemoryRouter>{ui}</MemoryRouter>));
  const html = el.textContent ?? '';
  act(() => root.unmount());
  return html;
}

describe('pareja: pantallas de cada forma de organizarse', () => {
  const base: Household = {
    id: 'h',
    name: 'Casa',
    members: ['a', 'b'],
    memberNames: { a: 'Ana', b: 'Beto' },
    splitMode: 'equal',
    weights: {},
    fundTargets: { a: 300000, b: 300000 },
    providerUid: 'a',
    createdBy: 'a',
    createdAt: now,
  };
  const names = (u: string) => (u === 'a' ? 'Tú' : 'Beto');
  const txs = [
    tx({ amountCents: 100000, amountMxnCents: 100000, createdBy: 'a' }),
    tx({
      kind: 'income',
      tags: ['aporte'],
      amountCents: 300000,
      amountMxnCents: 300000,
      createdBy: 'a',
    }),
  ];

  for (const mode of MODES.map((m) => m.value)) {
    it(`se muestra sin errores: ${mode}`, () => {
      const h = { ...base, splitMode: mode };
      const month = householdMonth(h, txs);
      const text = render(
        <>
          <MoneyArrangement household={h} names={names} />
          <HouseholdSummary household={h} month={month} names={names} uid="a" />
        </>,
      );
      expect(text).toContain('¿Cómo se organizan con el dinero?');
      if (mode === 'fund') expect(text).toContain('Registrar mi aporte al fondo');
      if (mode === 'pooled') expect(text).toContain('sin deudas entre ustedes');
      if (mode === 'equal') expect(text).toContain('Para quedar a mano');
    });
  }
});

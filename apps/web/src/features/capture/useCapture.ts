import { useMemo, useState } from 'react';
import { examplesFor, profilePersonas, type Persona } from '@fina/core';
import { parseMany, parseReminders, type ParsedEntry, type ParseResult } from '@fina/parser';
import { hasWorker } from '@/config';
import { aiCategorize } from '@/lib/api';
import { commitEntries, parseContext, saveTransaction, type CommitOptions } from '@/lib/actions';
import { saveReminders } from '@/lib/reminders';
import { getDocs, useData } from '@/stores/data';

/** Lógica compartida de captura: interpreta mientras escribes y guarda con Enter. */
export function useCapture() {
  const [text, setTextState] = useState('');
  /** Dijiste que "pagar luz 500 el 15" sí era un gasto ya hecho. */
  const [asExpense, setAsExpense] = useState(false);
  const setText = (t: string) => {
    if (!t.trim()) setAsExpense(false);
    setTextState(t);
  };
  const rules = useData((s) => s.data.rules);
  const accounts = useData((s) => s.data.accounts);
  const loans = useData((s) => s.data.loans);
  // "pagar luz 500 el 15" va a la agenda, no a tus gastos.
  const reminders = useMemo(
    () => (asExpense || !text.trim() ? [] : parseReminders(text, parseContext())),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [text, asExpense, accounts],
  );
  const results: ParseResult[] = useMemo(() => {
    if (!text.trim() || reminders.length) return [];
    return parseMany(text, parseContext());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, reminders, rules, accounts, loans]);
  const entries = results
    .filter((r): r is { ok: true; entry: ParsedEntry } => r.ok)
    .map((r) => r.entry);
  const problems = results.filter((r) => !r.ok);

  async function submit(opts: CommitOptions = {}): Promise<boolean> {
    if (reminders.length) {
      await saveReminders(reminders, opts.space);
      setText('');
      return true;
    }
    if (!entries.length) return false;
    const txs = await commitEntries(entries, opts);
    setText('');
    // Respaldo con IA para frases ambiguas (solo si hay Worker configurado).
    if (hasWorker()) {
      for (const tx of txs) {
        if (tx.status !== 'review') continue;
        void aiCategorize(tx.rawText ?? tx.description)
          .then(({ categoryId }) => {
            const current = getDocs('transactions').find((t) => t.id === tx.id);
            if (categoryId && current && current.status === 'review')
              void saveTransaction({ ...current, categoryId, status: 'cleared' }, { learn: false });
          })
          .catch(() => {});
      }
    }
    return true;
  }

  return {
    text,
    setText,
    results,
    entries,
    reminders,
    ready: entries.length + reminders.length > 0,
    asExpense: () => setAsExpense(true),
    problems,
    submit,
  };
}

/** Ejemplos según tu tipo de persona (estudiante: "lonche 45"; trabajo: "+15000 quincena"…). */
export function useExamples(): string[] {
  const profile = useData((s) => s.profile);
  const key = profilePersonas(profile).join(',');
  return useMemo(() => {
    if (!key) return EXAMPLES;
    const own = examplesFor(key.split(',') as Persona[]);
    return [...own, ...EXAMPLES.filter((e) => !own.includes(e))];
  }, [key]);
}

export const EXAMPLES = [
  'galleta 30',
  'uber 85',
  'pagar luz 500 el 15',
  'ayer tacos 120',
  '+15000 quincena',
  'netflix 299 cada mes',
  'cena 900 entre 3',
  'tv 12000 a 12 msi con nu',
  'le presté 200 a Juan',
  'gasolina 500 con bbva',
  'tacos 120, refresco 25',
];

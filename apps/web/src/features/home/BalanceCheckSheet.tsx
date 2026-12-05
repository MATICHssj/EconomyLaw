import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { PenLine, Plus, X } from 'lucide-react';
import {
  ACCOUNT_TYPE_LABELS,
  BALANCE_CHECK_LABELS,
  BALANCE_CHECK_OPTIONS,
  LIABILITY_TYPES,
  LIQUID_TYPES,
  balanceCheckDue,
  isDemoDoc,
  shownBalance,
  todayISO,
  type Account,
  type BalanceCheckEvery,
  type ISODate,
  type Settings,
} from '@fina/core';
import { saveBalanceCheck } from '@/lib/actions';
import { useFinance } from '@/lib/finance';
import { useData, useDocs } from '@/stores/data';
import { useUI } from '@/stores/ui';
import { AccountIcon } from '@/components/icons';
import { Button, Chip, Input, Money, Select, Sheet, cx } from '@/components/ui';

/* ——————————————— ¿Toca preguntar al abrir la app? ——————————————— */

const ASKED_KEY = 'fina:balance-check-asked';

/** Toca si ya pasó el tiempo elegido y hoy no te lo hemos preguntado en este teléfono. */
export function autoPromptDue(settings: Settings, today: ISODate): boolean {
  if (!balanceCheckDue(settings.balanceCheckEvery, settings.balanceCheckedAt, today)) return false;
  try {
    return localStorage.getItem(ASKED_KEY) !== today;
  } catch {
    return true;
  }
}

function markAsked(today: ISODate) {
  try {
    localStorage.setItem(ASKED_KEY, today);
  } catch {
    /* sin almacenamiento: solo se pregunta de nuevo */
  }
}

/**
 * Al abrir la app (o volver a ella), si toca, abre "Ponte al corriente".
 * Nunca interrumpe: solo en Inicio, sin otra hoja abierta, sin datos de ejemplo
 * y una vez al día como máximo.
 */
export function useBalanceCheckAutoOpen() {
  const { pathname } = useLocation();
  const path = useRef(pathname);
  path.current = pathname;
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const check = () => {
      if (document.visibilityState === 'hidden') return;
      const s = useData.getState();
      const ui = useUI.getState();
      if (!s.ready || ui.captureOpen || ui.editingTxId || ui.balanceCheckOpen) return;
      if (path.current !== '/' || document.body.style.overflow === 'hidden') return;
      if (s.data.accounts.some(isDemoDoc) || s.data.transactions.some(isDemoDoc)) return;
      const today = todayISO();
      if (!autoPromptDue(s.settings, today)) return;
      markAsked(today);
      ui.setBalanceCheck(true);
    };
    const later = (ms: number) => {
      clearTimeout(timer);
      timer = setTimeout(check, ms);
    };
    later(700);
    const onVisible = () => document.visibilityState === 'visible' && later(500);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);
}

/* ——————————————— La hoja ——————————————— */

interface NewRow {
  key: number;
  name: string;
  type: Account['type'];
  institution?: string;
  amountCents: number;
}

const QUICK: Array<{ label: string; name: string; type: Account['type']; institution?: string }> = [
  { label: 'Efectivo', name: 'Efectivo', type: 'cash', institution: 'cash' },
  { label: 'Cuenta de banco', name: 'Mi cuenta de banco', type: 'debit' },
  { label: 'Tarjeta de crédito', name: 'Mi tarjeta de crédito', type: 'credit' },
  { label: 'Mercado Pago', name: 'Mercado Pago', type: 'wallet', institution: 'mercadopago' },
  { label: 'Ahorro', name: 'Mi ahorro', type: 'savings' },
  { label: 'Vales', name: 'Vales de despensa', type: 'voucher' },
];

const GROUPS: Array<{ label: string; types: Account['type'][] }> = [
  { label: 'Para gastar', types: ['cash', 'debit', 'wallet', 'voucher'] },
  { label: 'Ahorro e inversión', types: ['savings', 'investment'] },
  { label: 'Tarjetas y créditos (lo que debes)', types: ['credit', 'loan'] },
];

/** Campo de monto compacto (para filas). Vacío = no lo tocaste. */
function AmountField({
  label,
  value,
  placeholder,
  onChange,
  autoFocus,
}: {
  label: string;
  value: number | undefined;
  placeholder: number;
  onChange: (cents: number | undefined) => void;
  autoFocus?: boolean;
}) {
  const [text, setText] = useState(value === undefined ? '' : String(value / 100));
  const shown = useRef(value);
  useEffect(() => {
    if (value !== shown.current) {
      setText(value === undefined ? '' : String(value / 100));
      shown.current = value;
    }
  }, [value]);
  return (
    <div className="relative w-36 shrink-0">
      <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted">
        $
      </span>
      <Input
        aria-label={label}
        inputMode="decimal"
        autoFocus={autoFocus}
        className="pl-6 text-right font-semibold tabular-nums"
        placeholder={(Math.max(0, placeholder) / 100).toLocaleString('es-MX', {
          minimumFractionDigits: placeholder > 0 && placeholder % 100 ? 2 : 0,
          maximumFractionDigits: 2,
        })}
        value={text}
        onChange={(e) => {
          const t = e.target.value.replace(/[^\d.,]/g, '');
          setText(t);
          const n = Number(t.replace(/,/g, ''));
          const cents = t === '' || !Number.isFinite(n) ? undefined : Math.round(n * 100);
          shown.current = cents;
          onChange(cents);
        }}
      />
    </div>
  );
}

export function BalanceCheckSheet() {
  const open = useUI((s) => s.balanceCheckOpen);
  const setOpen = useUI((s) => s.setBalanceCheck);
  const openCapture = useUI((s) => s.openCapture);
  const settings = useData((s) => s.settings);
  const updateSettings = useData((s) => s.updateSettings);
  const accounts = useDocs('accounts');
  const f = useFinance();
  const nav = useNavigate();
  const freqId = useId();
  /** Solo lo que cambiaste: id de cuenta → lo que tienes (o debes) hoy. */
  const [targets, setTargets] = useState<Record<string, number | undefined>>({});
  const [created, setCreated] = useState<NewRow[]>([]);
  const [saving, setSaving] = useState(false);
  const nextKey = useRef(1);

  useEffect(() => {
    if (open) {
      setTargets({});
      setCreated([]);
    }
  }, [open]);

  const active = useMemo(() => accounts.filter((a) => !a.archived), [accounts]);
  const close = () => setOpen(false);

  // Cómo quedarías con lo que escribiste (para que veas el resultado antes de guardar).
  const preview = useMemo(() => {
    let have = 0;
    let owe = 0;
    const add = (type: Account['type'], shown: number) => {
      if (LIABILITY_TYPES.has(type)) owe += Math.max(0, shown);
      else if (LIQUID_TYPES.has(type)) have += shown;
    };
    for (const a of active) {
      const t = targets[a.id];
      add(a.type, t ?? shownBalance(a, f.balances[a.id] ?? 0));
    }
    for (const c of created) add(c.type, c.amountCents);
    return { have, owe };
  }, [active, targets, created, f.balances]);

  async function save() {
    setSaving(true);
    try {
      await saveBalanceCheck({
        updates: active
          .filter((a) => targets[a.id] !== undefined)
          .map((a) => ({ account: a, balance: f.balances[a.id] ?? 0, target: targets[a.id]! })),
        created: created.filter((c) => c.name.trim() || c.amountCents),
      });
      close();
    } finally {
      setSaving(false);
    }
  }

  function addRow(q: (typeof QUICK)[number]) {
    const used = new Set([...active.map((a) => a.name), ...created.map((c) => c.name)]);
    let name = q.name;
    for (let i = 2; used.has(name); i++) name = `${q.name} ${i}`;
    setCreated((c) => [
      ...c,
      { key: nextKey.current++, name, type: q.type, institution: q.institution, amountCents: 0 },
    ]);
  }

  const changed = Object.values(targets).filter((v) => v !== undefined).length + created.length;

  return (
    <Sheet
      open={open}
      onClose={close}
      title="Ponte al corriente"
      focusFirstField={false}
      footer={
        <div className="space-y-2">
          <Button block size="lg" disabled={saving} onClick={() => void save()}>
            {changed ? 'Guardar y quedar al día' : 'Todo cuadra, listo'}
          </Button>
          <Button block variant="ghost" onClick={close}>
            Ahora no
          </Button>
        </div>
      }
    >
      <div className="space-y-5">
        <p className="text-sm text-muted">
          Dime cuánto tienes <b className="text-ink">hoy de verdad</b>. Cambia solo lo que no
          cuadre: yo hago el ajuste y no cuenta como gasto ni ingreso.
        </p>

        {GROUPS.map((g) => {
          const list = active.filter((a) => g.types.includes(a.type));
          if (!list.length) return null;
          return (
            <section key={g.label} className="space-y-2">
              <h3 className="text-xs font-semibold tracking-wide text-muted uppercase">
                {g.label}
              </h3>
              {list.map((a) => {
                const calc = shownBalance(a, f.balances[a.id] ?? 0);
                const t = targets[a.id];
                const diff = t === undefined ? 0 : t - calc;
                const owe = LIABILITY_TYPES.has(a.type);
                return (
                  <div
                    key={a.id}
                    className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-2.5"
                  >
                    <AccountIcon account={a} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-ink">{a.name}</p>
                      <p className="text-xs leading-snug text-muted">
                        {diff ? (
                          <span
                            className={
                              diff > 0 !== owe
                                ? 'text-income'
                                : 'text-amber-600 dark:text-amber-400'
                            }
                          >
                            Ajuste <Money cents={diff} signed />
                          </span>
                        ) : calc < 0 ? (
                          <span className="text-amber-600 dark:text-amber-400">
                            No cuadra: la app calcula <Money cents={calc} />
                          </span>
                        ) : (
                          <>
                            {owe ? 'Debes' : 'La app calcula'} <Money cents={calc} />
                          </>
                        )}
                      </p>
                    </div>
                    <AmountField
                      label={
                        owe ? `Lo que debes hoy en ${a.name}` : `Lo que tienes hoy en ${a.name}`
                      }
                      value={t}
                      placeholder={calc}
                      onChange={(v) => setTargets((m) => ({ ...m, [a.id]: v }))}
                    />
                  </div>
                );
              })}
            </section>
          );
        })}

        {created.length > 0 && (
          <section className="space-y-2">
            <h3 className="text-xs font-semibold tracking-wide text-muted uppercase">Nuevas</h3>
            {created.map((c) => (
              <div
                key={c.key}
                className="flex items-center gap-2 rounded-2xl border border-accent-200 bg-accent-50/50 p-2.5 dark:border-accent-900 dark:bg-accent-950/30"
              >
                <div className="min-w-0 flex-1">
                  <Input
                    aria-label="Nombre de la cuenta"
                    value={c.name}
                    maxLength={60}
                    onChange={(e) =>
                      setCreated((rows) =>
                        rows.map((r) => (r.key === c.key ? { ...r, name: e.target.value } : r)),
                      )
                    }
                  />
                  <p className="mt-1 px-1 text-xs text-muted">
                    {ACCOUNT_TYPE_LABELS[c.type]}
                    {LIABILITY_TYPES.has(c.type) ? ' · ¿cuánto debes?' : ' · ¿cuánto tienes?'}
                  </p>
                </div>
                <AmountField
                  label={
                    LIABILITY_TYPES.has(c.type)
                      ? `Lo que debes hoy en ${c.name}`
                      : `Lo que tienes hoy en ${c.name}`
                  }
                  value={c.amountCents || undefined}
                  placeholder={0}
                  autoFocus
                  onChange={(v) =>
                    setCreated((rows) =>
                      rows.map((r) => (r.key === c.key ? { ...r, amountCents: v ?? 0 } : r)),
                    )
                  }
                />
                <button
                  type="button"
                  aria-label={`Quitar ${c.name}`}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-muted hover:bg-surface-2"
                  onClick={() => setCreated((rows) => rows.filter((r) => r.key !== c.key))}
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            ))}
          </section>
        )}

        <section className="space-y-2">
          <h3 className="text-sm font-semibold text-ink">
            {active.length ? '¿Te falta alguna?' : '¿Dónde tienes tu dinero? Toca para agregar'}
          </h3>
          <div className="flex flex-wrap gap-2">
            {QUICK.filter(
              (q) =>
                !q.institution ||
                ![...active, ...created].some((a) => a.institution === q.institution),
            ).map((q) => (
              <Chip key={q.label} onClick={() => addRow(q)}>
                <Plus className="mr-1 inline h-3.5 w-3.5" aria-hidden />
                {q.label}
              </Chip>
            ))}
          </div>
        </section>

        <div
          className={cx(
            'grid grid-cols-2 gap-2 rounded-2xl bg-surface-2 p-3 text-sm',
            !active.length && !created.length && 'hidden',
          )}
        >
          <div>
            <p className="text-xs text-muted">Te quedaría para gastar</p>
            <Money cents={preview.have} className="text-lg font-bold text-ink" />
          </div>
          <div>
            <p className="text-xs text-muted">Y debes</p>
            <Money cents={preview.owe} className="text-lg font-bold text-ink" />
          </div>
        </div>

        <button
          type="button"
          className="flex w-full items-center gap-3 rounded-2xl border border-dashed border-line p-3 text-left text-sm hover:border-accent-300"
          onClick={() => {
            close();
            openCapture('ayer ');
          }}
        >
          <PenLine className="h-5 w-5 shrink-0 text-accent-600" aria-hidden />
          <span>
            <b className="text-ink">¿Se te pasó anotar algo?</b>{' '}
            <span className="text-muted">
              Anótalo primero y así sabrás en qué se fue. Si no te acuerdas, solo pon cuánto tienes.
            </span>
          </span>
        </button>

        <div className="flex items-center justify-between gap-3">
          <label htmlFor={freqId} className="text-sm text-muted">
            Preguntarme al abrir la app
          </label>
          <div className="w-48 shrink-0">
            <Select
              id={freqId}
              value={settings.balanceCheckEvery}
              onChange={(e) =>
                void updateSettings({ balanceCheckEvery: e.target.value as BalanceCheckEvery })
              }
              options={BALANCE_CHECK_OPTIONS.map((v) => ({
                value: v,
                label: BALANCE_CHECK_LABELS[v],
              }))}
            />
          </div>
        </div>
        {active.length > 0 && (
          <button
            type="button"
            className="text-sm font-medium text-accent-700 dark:text-accent-300"
            onClick={() => {
              close();
              nav('/cuentas');
            }}
          >
            Ver y editar mis cuentas
          </button>
        )}
      </div>
    </Sheet>
  );
}

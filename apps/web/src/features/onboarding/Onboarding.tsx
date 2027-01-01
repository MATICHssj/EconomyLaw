import {
  LEVEL_CHOICES,
  chooseLevel,
  levelInfo,
  type LevelChoice,
} from '@/features/levels/useLevelChoice';
import { RestoreBackup } from '@/features/settings/RestoreBackup';
import { config } from '@/config';
import { EmojiIcon, LEVEL_ICONS } from '@/components/icons';
import { useState } from 'react';
import { ArrowLeft, Check, ChevronDown } from 'lucide-react';
import {
  ACCOUNT_TYPE_ICONS,
  BRAND,
  BUDGET_METHOD_INFO,
  INSTITUTIONS,
  SPLIT_PRESETS,
  featureOn,
  presetGroups,
  withOverride,
  PERSONAS,
  PERSONA_INFO,
  examplesFor,
  incomeCategoryIds,
  mainSchedule,
  missingExtraCategories,
  missingPersonaCategories,
  monthlyEstimate,
  sourcesForPersonas,
  suggestedLevelFor,
  type IncomeSource,
  todayISO,
  type Persona,
  type AccountType,
  type Level,
} from '@fina/core';
import { parse } from '@fina/parser';
import {
  applyChanges,
  loadDemoData,
  newAccount,
  parseContext,
  setBudgetMethod,
} from '@/lib/actions';
import { IncomeSourcesEditor } from '@/features/income/IncomeSourcesEditor';
import { useData } from '@/stores/data';
import { useSession } from '@/stores/session';
import { Button, Chip, Input, MoneyInput, Sheet, cx } from '@/components/ui';
import { LevelGuide } from '@/features/levels/LevelGuide';
import { Logo } from '@/components/Logo';
import { EntryPreview } from '@/features/capture/EntryPreview';

const QUICK_ACCOUNTS: Array<{ id: string; type: AccountType; label: string }> = [
  { id: 'cash', type: 'cash', label: 'Efectivo' },
  { id: 'bbva', type: 'debit', label: 'BBVA' },
  { id: 'nu', type: 'credit', label: 'Nu' },
  { id: 'mercadopago', type: 'wallet', label: 'Mercado Pago' },
  { id: 'santander', type: 'debit', label: 'Santander' },
  { id: 'banorte', type: 'debit', label: 'Banorte' },
  { id: 'banamex', type: 'debit', label: 'Banamex' },
  { id: 'hsbc', type: 'debit', label: 'HSBC' },
  { id: 'azteca', type: 'debit', label: 'Banco Azteca' },
  { id: 'spin', type: 'wallet', label: 'Spin by OXXO' },
  { id: 'hey', type: 'debit', label: 'Hey Banco' },
  { id: 'stori', type: 'credit', label: 'Stori' },
  { id: 'bancoppel', type: 'debit', label: 'BanCoppel' },
  { id: 'klar', type: 'credit', label: 'Klar' },
  { id: 'plata', type: 'credit', label: 'Plata' },
  { id: 'uala', type: 'debit', label: 'Ualá' },
  { id: 'liverpool', type: 'credit', label: 'Liverpool' },
  { id: 'edenred', type: 'voucher', label: 'Vales' },
];

const STEPS = ['welcome', 'name', 'persona', 'level', 'income', 'accounts', 'try'] as const;

/** Bienvenida guiada: nombre, nivel, quincena, cuentas y tu primer gasto. */
export function Onboarding() {
  const user = useSession((s) => s.user);
  const updateProfile = useData((s) => s.updateProfile);
  const [step, setStep] = useState(0);
  const [name, setName] = useState(user?.name?.split(' ')[0] ?? '');
  const [levelChoice, setLevelChoice] = useState<LevelChoice>('basic');
  const level: Level = levelChoice === 'different' ? 'expert' : levelChoice;
  const [guideOpen, setGuideOpen] = useState(false);
  /** Cómo quiere repartir: 'later', 'category', 'zero' o un reparto listo ('50-30-20'…). */
  const [split, setSplit] = useState('later');
  const [personas, setPersonas] = useState<Persona[]>([]);
  const [sources, setSources] = useState<IncomeSource[]>([]);
  const [sourcesTouched, setSourcesTouched] = useState(false);
  const [accounts, setAccounts] = useState<Record<string, { selected: boolean; balance: number }>>({
    cash: { selected: true, balance: 0 },
  });
  const [tryText, setTryText] = useState('');
  const [entering, setEntering] = useState(false);
  const current = STEPS[step]!;
  const next = () => setStep((s) => Math.min(STEPS.length - 1, s + 1));
  const back = () => setStep((s) => Math.max(0, s - 1));
  const tryResult = tryText ? parse(tryText, parseContext()) : null;

  async function finish(withDemo = false) {
    const selected =
      level === 'basic'
        ? [['cash', { selected: true, balance: accounts.cash?.balance ?? 0 }] as const]
        : Object.entries(accounts).filter(([, v]) => v.selected);
    // Con datos de ejemplo no creamos cuentas en $0: el ejemplo ya trae las suyas y saldrían repetidas.
    const accDocs = selected
      .filter(([, v]) => !withDemo || v.balance !== 0)
      .map(([id, v]) => {
        const inst = INSTITUTIONS.find((i) => i.id === id)!;
        const quick = QUICK_ACCOUNTS.find((q) => q.id === id)!;
        return newAccount({
          name:
            level === 'basic'
              ? 'Mi dinero'
              : quick.type === 'credit'
                ? `${inst.name} Crédito`
                : inst.name,
          type: quick.type,
          institution: id,
          color: inst.color,
          icon: ACCOUNT_TYPE_ICONS[quick.type],
          openingBalanceCents: quick.type === 'credit' ? -v.balance : v.balance,
          credit:
            quick.type === 'credit'
              ? { limitCents: 0, cutoffDay: 5, dueDay: 25, annualRate: 0.6, minPaymentRate: 0.05 }
              : undefined,
        });
      });
    const existing = useData.getState().data.accounts;
    if (!existing.length)
      await applyChanges(
        accDocs.map((doc) => ({
          space: 'personal' as const,
          col: 'accounts' as const,
          before: null,
          after: doc,
        })),
      );
    await updateProfile({
      name,
      level,
      persona: personas[0],
      personas,
      incomeSources: sources,
      payday: mainSchedule(sources) ?? { type: 'biweekly', days: [15, 30] },
      monthlyIncomeCents: sources.reduce((sum, x) => sum + monthlyEstimate(x), 0) || undefined,
      currency: 'MXN',
      locale: 'es-MX',
      email: user?.email,
      onboarded: true,
      createdAt: new Date().toISOString(),
    });
    // Categorías de su tipo de persona (estudiante: beca, útiles, lonche…).
    const have = useData.getState().data.categories.map((c) => c.id);
    const extra = [
      ...missingPersonaCategories(personas, have),
      ...missingExtraCategories(incomeCategoryIds(sources), have),
    ].filter((c, i, all) => all.findIndex((x) => x.id === c.id) === i);
    if (extra.length)
      await applyChanges(
        extra.map((doc) => ({
          space: 'personal' as const,
          col: 'categories' as const,
          before: null,
          after: doc,
        })),
      );
    if (levelChoice === 'different') await chooseLevel('different');
    // Ya nos dijo cuánto tiene hoy: no se lo volvemos a preguntar al entrar.
    await useData.getState().updateSettings({ balanceCheckedAt: todayISO() });
    // Su forma de repartir (no todos usan 50/30/20). Si eligió una, prendemos
    // Presupuesto aunque no sea de su nivel.
    if (split !== 'later') {
      let overrides = useData.getState().settings.featureOverrides;
      if (!featureOn(level, 'budgets', overrides))
        overrides = withOverride(level, overrides, 'budgets', true);
      if (split === 'zero' && !featureOn(level, 'zeroBudget', overrides))
        overrides = withOverride(level, overrides, 'zeroBudget', true);
      await setBudgetMethod(
        split === 'category' || split === 'zero'
          ? { budgetMethod: split, featureOverrides: overrides }
          : {
              budgetMethod: 'split',
              budgetSplit: { preset: split, groups: presetGroups(split) },
              featureOverrides: overrides,
            },
      );
    }
    if (withDemo) await loadDemoData();
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-lg flex-col px-5 pt-[max(1.25rem,env(safe-area-inset-top))] pb-[max(1.25rem,env(safe-area-inset-bottom))]">
      <div className="mb-6 flex items-center gap-3">
        {step > 0 ? (
          <button
            type="button"
            onClick={back}
            aria-label="Regresar"
            className="rounded-full p-2 text-muted hover:bg-surface-2"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
        ) : (
          <span className="h-9 w-9" />
        )}
        <div className="flex flex-1 gap-1.5" aria-label={`Paso ${step + 1} de ${STEPS.length}`}>
          {STEPS.map((s, i) => (
            <span
              key={s}
              className={cx(
                'h-1.5 flex-1 rounded-full transition',
                i <= step ? 'bg-accent-600' : 'bg-line',
              )}
            />
          ))}
        </div>
      </div>

      <div className="flex-1">
        {current === 'welcome' && (
          <div className="flex h-full flex-col justify-center gap-6 py-8">
            <Logo size="lg" />
            <h1 className="text-3xl leading-tight font-bold text-ink">{BRAND.slogan}</h1>
            <div className="space-y-3">
              {[
                [
                  'i:sparkles',
                  'Anota en 3 segundos',
                  'Escribe "tacos 120" y listo. Yo adivino la categoría, la cuenta y la fecha.',
                ],
                [
                  'i:sprout',
                  'Crece contigo',
                  'Empieza fácil y, cuando quieras, activa presupuestos, MSI, deudas, inversiones y SAT.',
                ],
                [
                  'i:people',
                  'Solo o en pareja',
                  'Lleven juntos los gastos de la casa con cuentas claras.',
                ],
                [
                  'i:book',
                  'Aprende mientras usas',
                  'Misiones y lecciones cortitas para que tu dinero rinda más.',
                ],
              ].map(([e, t, d]) => (
                <div key={t} className="flex gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-50 text-accent-700 dark:bg-accent-950/60 dark:text-accent-200">
                    <EmojiIcon emoji={e} className="h-5 w-5" />
                  </span>
                  <div>
                    <p className="font-semibold text-ink">{t}</p>
                    <p className="text-sm text-muted">{d}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {current === 'name' && (
          <div className="space-y-4">
            <h1 className="text-2xl font-bold text-ink">¿Cómo te llamas?</h1>
            <p className="text-muted">Para saludarte como se debe.</p>
            <Input
              aria-label="Tu nombre"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Tu nombre"
              autoFocus
              autoComplete="given-name"
              onKeyDown={(e) => e.key === 'Enter' && next()}
            />
          </div>
        )}

        {current === 'persona' && (
          <div className="space-y-4">
            <h1 className="text-2xl font-bold text-ink">¿Qué te describe?</h1>
            <p className="text-muted">
              Elige <b className="text-ink">todos los que apliquen</b>: puedes ser estudiante y
              trabajar, tener sueldo y negocio, o varios negocios. Así te hablo en tu idioma.
            </p>
            <div className="grid grid-cols-2 gap-2" role="group" aria-label="Tipo de persona">
              {PERSONAS.map((p) => {
                const on = personas.includes(p);
                return (
                  <button
                    key={p}
                    type="button"
                    role="checkbox"
                    aria-checked={on}
                    onClick={() => {
                      const list = on ? personas.filter((x) => x !== p) : [...personas, p];
                      setPersonas(list);
                      setLevelChoice(suggestedLevelFor(list));
                      if (!sourcesTouched) setSources(sourcesForPersonas(list));
                    }}
                    className={cx(
                      'relative flex flex-col items-start gap-1.5 rounded-2xl border-2 p-3 text-left transition',
                      on
                        ? 'border-accent-500 bg-accent-50 dark:bg-accent-950/40'
                        : 'border-line bg-surface hover:border-accent-300',
                    )}
                  >
                    {on && (
                      <Check
                        className="absolute top-2.5 right-2.5 h-4 w-4 text-accent-600"
                        aria-hidden
                      />
                    )}
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-surface-2 text-accent-700 dark:text-accent-300">
                      <EmojiIcon emoji={PERSONA_INFO[p].icon} className="h-5 w-5" />
                    </span>
                    <span className="font-semibold text-ink">{PERSONA_INFO[p].label}</span>
                    <span className="text-xs leading-snug text-muted">
                      {PERSONA_INFO[p].description}
                    </span>
                  </button>
                );
              })}
            </div>
            <p className="text-xs text-muted">Puedes cambiarlo después en Ajustes.</p>
          </div>
        )}

        {current === 'level' && (
          <div className="space-y-4">
            <h1 className="text-2xl font-bold text-ink">¿Cómo quieres llevar tu dinero?</h1>
            <p className="text-muted">
              Puedes cambiarlo cuando quieras. Nunca pierdes información.
            </p>
            <div className="space-y-3" role="radiogroup">
              {LEVEL_CHOICES.map((l) => (
                <button
                  key={l}
                  type="button"
                  role="radio"
                  aria-checked={levelChoice === l}
                  onClick={() => setLevelChoice(l)}
                  className={cx(
                    'w-full rounded-2xl border-2 p-4 text-left transition',
                    levelChoice === l
                      ? 'border-accent-500 bg-accent-50 dark:bg-accent-950/40'
                      : 'border-line bg-surface hover:border-accent-300',
                  )}
                >
                  <div className="flex items-center gap-2">
                    <LevelIcon level={l === 'different' ? 'expert' : l} />
                    <span className="text-lg font-bold text-ink">{levelInfo(l).label}</span>
                    {levelChoice === l && <Check className="ml-auto h-5 w-5 text-accent-600" />}
                  </div>
                  <p className="mt-1 font-medium text-ink">“{levelInfo(l).tagline}”</p>
                  <p className="mt-1 text-sm text-muted">{levelInfo(l).description}</p>
                </button>
              ))}
            </div>
            <Button variant="ghost" block onClick={() => setGuideOpen(true)}>
              ¿Qué incluye cada nivel? Ver con ejemplos
            </Button>
            {/* Opcional: cerrado para no llenar de opciones el primer día. */}
            <details className="group rounded-2xl border border-line bg-surface p-3">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-2">
                <span className="min-w-0">
                  <span className="block font-semibold text-ink">
                    ¿Cómo quieres repartir tu dinero?
                  </span>
                  <span className="block text-sm text-muted">
                    Opcional ·{' '}
                    {split === 'later'
                      ? 'lo veo después'
                      : split === 'category'
                        ? BUDGET_METHOD_INFO.category.short
                        : split === 'zero'
                          ? BUDGET_METHOD_INFO.zero.label
                          : `${SPLIT_PRESETS.find((p) => p.id === split)?.label ?? ''} · ${SPLIT_PRESETS.find((p) => p.id === split)?.title ?? ''}`}
                  </span>
                </span>
                <ChevronDown
                  className="h-5 w-5 shrink-0 text-muted transition group-open:rotate-180"
                  aria-hidden
                />
              </summary>
              <div className="mt-2 space-y-2">
                <p className="text-sm text-muted">
                  No todos se guían por 50/30/20. Elige una o déjalo para después; también puedes
                  armar la tuya en Ajustes.
                </p>
                <div className="flex flex-wrap gap-2" role="group" aria-label="Forma de repartir">
                  <Chip active={split === 'later'} onClick={() => setSplit('later')}>
                    Lo veo después
                  </Chip>
                  <Chip active={split === 'category'} onClick={() => setSplit('category')}>
                    {BUDGET_METHOD_INFO.category.short}
                  </Chip>
                  {SPLIT_PRESETS.map((p) => (
                    <Chip key={p.id} active={split === p.id} onClick={() => setSplit(p.id)}>
                      {p.label} · {p.title}
                    </Chip>
                  ))}
                  <Chip active={split === 'zero'} onClick={() => setSplit('zero')}>
                    {BUDGET_METHOD_INFO.zero.label}
                  </Chip>
                </div>
                <p className="text-sm text-ink" aria-live="polite">
                  {split === 'later'
                    ? 'Sin presupuesto por ahora: solo verás en qué se te va.'
                    : split === 'category' || split === 'zero'
                      ? BUDGET_METHOD_INFO[split].hint
                      : SPLIT_PRESETS.find((p) => p.id === split)?.forWho}
                </p>
              </div>
            </details>
            <Sheet
              open={guideOpen}
              onClose={() => setGuideOpen(false)}
              title="¿Qué incluye cada nivel?"
              focusFirstField={false}
            >
              <LevelGuide
                current={level}
                initial={level}
                onUse={(l) => {
                  setLevelChoice(l);
                  setGuideOpen(false);
                }}
              />
            </Sheet>
          </div>
        )}

        {current === 'income' && (
          <div className="space-y-4">
            <h1 className="text-2xl font-bold text-ink">¿De dónde te llega dinero?</h1>
            <p className="text-muted">
              Agrega todo lo que te cae: sueldos, negocios, comisiones, lo que te dan… Si el monto o
              la fecha cambian, también se puede. Los montos son opcionales.
            </p>
            <IncomeSourcesEditor
              sources={sources}
              onChange={(next) => {
                setSourcesTouched(true);
                setSources(next);
              }}
            />
          </div>
        )}

        {current === 'accounts' && (
          <div className="space-y-4">
            {level === 'basic' ? (
              <>
                <h1 className="text-2xl font-bold text-ink">¿Cuánto dinero traes hoy?</h1>
                <p className="text-muted">
                  Suma lo que tienes en efectivo y en tu cuenta. Es opcional: también puedes empezar
                  desde cero.
                </p>
                <MoneyInput
                  label="Mi dinero hoy"
                  value={accounts.cash?.balance ?? 0}
                  onChange={(v) => setAccounts({ cash: { selected: true, balance: v } })}
                />
              </>
            ) : (
              <>
                <h1 className="text-2xl font-bold text-ink">¿Qué cuentas usas?</h1>
                <p className="text-muted">
                  Elige las tuyas y, si quieres, pon su saldo actual. Las tarjetas de crédito se
                  configuran después (corte y pago). ¿Tienes otra o varias del mismo banco?
                  Agrégalas en Más → Tarjetas.
                </p>
                <div className="flex flex-wrap gap-2">
                  {QUICK_ACCOUNTS.map((a) => (
                    <Chip
                      key={a.id}
                      active={!!accounts[a.id]?.selected}
                      onClick={() =>
                        setAccounts((s) => ({
                          ...s,
                          [a.id]: { selected: !s[a.id]?.selected, balance: s[a.id]?.balance ?? 0 },
                        }))
                      }
                    >
                      {a.label}
                      {a.type === 'credit' && ' (crédito)'}
                    </Chip>
                  ))}
                </div>
                <div className="space-y-3">
                  {Object.entries(accounts)
                    .filter(([, v]) => v.selected)
                    .map(([id, v]) => {
                      const q = QUICK_ACCOUNTS.find((x) => x.id === id)!;
                      return (
                        <MoneyInput
                          key={id}
                          label={
                            q.type === 'credit'
                              ? `${q.label}: ¿cuánto debes hoy?`
                              : `${q.label}: saldo actual`
                          }
                          value={v.balance}
                          onChange={(b) =>
                            setAccounts((s) => ({ ...s, [id]: { selected: true, balance: b } }))
                          }
                        />
                      );
                    })}
                </div>
              </>
            )}
          </div>
        )}

        {current === 'try' && (
          <div className="space-y-4">
            <h1 className="text-2xl font-bold text-ink">Pruébalo: anota algo</h1>
            <p className="text-muted">Escribe como hablas. Por ejemplo:</p>
            <div className="flex flex-wrap gap-2">
              {(personas.length
                ? examplesFor(personas).slice(0, 4)
                : ['galleta 30', 'uber 85', 'ayer tacos 120', '+15000 quincena']
              ).map((ex) => (
                <Chip key={ex} onClick={() => setTryText(ex)}>
                  {ex}
                </Chip>
              ))}
            </div>
            <Input
              aria-label="Prueba aquí"
              value={tryText}
              onChange={(e) => setTryText(e.target.value)}
              placeholder="Escribe aquí…"
              autoFocus
            />
            {tryResult?.ok && (
              <div className="animate-pop">
                <EntryPreview entry={tryResult.entry} />
                <p className="mt-2 text-sm text-income">
                  ¿Viste? Entendí el monto, la categoría y la fecha. (Esto es solo una prueba, no se
                  guarda).
                </p>
              </div>
            )}
            {tryResult && !tryResult.ok && (
              <p className="text-sm text-amber-700">{tryResult.message}</p>
            )}
            <p className="rounded-2xl bg-surface-2 p-3 text-sm text-muted">
              Después podrás anotar también por <b>WhatsApp</b> y con <b>tu voz</b>.
            </p>
          </div>
        )}
      </div>

      <div className="mt-6 space-y-2">
        {current === 'try' ? (
          <>
            <Button block size="lg" onClick={() => void finish(false)}>
              ¡Empezar!
            </Button>
            {!config.isDemoBuild && (
              <Button block variant="ghost" onClick={() => void finish(true)}>
                Explorar con datos de ejemplo (inventados)
              </Button>
            )}
          </>
        ) : (
          <Button block size="lg" onClick={next} disabled={current === 'name' && !name.trim()}>
            {current === 'welcome' ? 'Comenzar' : 'Continuar'}
          </Button>
        )}
        {current === 'name' && (
          <Button
            block
            variant="ghost"
            disabled={!name.trim() || entering}
            onClick={() => {
              setEntering(true);
              void finish();
            }}
          >
            Entrar ya y configurar después
          </Button>
        )}
        {current === 'welcome' && <RestoreBackup block label="Ya tengo mi archivo de Fina" />}
      </div>
    </div>
  );
}

function LevelIcon({ level }: { level: Level }) {
  const Icon = LEVEL_ICONS[level];
  return <Icon className="h-5 w-5 text-accent-600" strokeWidth={1.75} aria-hidden />;
}

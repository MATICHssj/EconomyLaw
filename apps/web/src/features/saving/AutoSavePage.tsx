import { Link } from 'react-router';
import { ArrowRight, Coins, PiggyBank, Wallet } from 'lucide-react';
import {
  autoSavedCents,
  monthStart,
  ROUND_UP_STEPS,
  roundUpOf,
  roundUpStatus,
  splitGroupsOf,
  todayISO,
  wishSummary,
  type SaveTarget,
  type SavingSettings,
} from '@fina/core';
import { newAccount, saveDoc } from '@/lib/actions';
import {
  defaultSaveTarget,
  hasSaveTarget,
  moveRoundUp,
  saveTargetOptions,
  targetFromKey,
  targetKey,
} from '@/lib/saving';
import { useData, useDocs } from '@/stores/data';
import {
  Button,
  Card,
  CardTitle,
  Chip,
  Money,
  MoneyInput,
  PageHeader,
  Select,
  Tip,
  Toggle,
} from '@/components/ui';

const PCTS = [5, 10, 15, 20, 25];

/** Ahorro automático: págate primero, alcancía de redondeo y lo que te sobró del mes. */
export default function AutoSavePage() {
  const settings = useData((s) => s.settings);
  const updateSettings = useData((s) => s.updateSettings);
  const accounts = useData((s) => s.data.accounts);
  const goals = useData((s) => s.data.goals);
  const txs = useData((s) => s.data.transactions);
  const wishes = useDocs('wishes');
  const saving = settings.saving;
  const today = todayISO();
  const options = saveTargetOptions(accounts, goals);
  const fallback = defaultSaveTarget(accounts, goals);
  const set = (patch: Partial<SavingSettings>) =>
    void updateSettings({ saving: { ...saving, ...patch } });
  const splitSave =
    settings.budgetMethod === 'split'
      ? splitGroupsOf(settings.budgetSplit)
          .filter((g) => g.kind === 'savings')
          .reduce((s, g) => s + g.pct, 0)
      : 0;
  const pcts =
    splitSave && !PCTS.includes(splitSave) ? [...PCTS, splitSave].sort((a, b) => a - b) : PCTS;
  const pf = saving.payFirst;
  const ru = saving.roundUp;
  const pfTarget: SaveTarget = hasSaveTarget(pf) ? pf : fallback;
  const ruTarget: SaveTarget = hasSaveTarget(ru) ? ru : fallback;
  const round = roundUpStatus(txs, ru);
  const payFirstMonth = autoSavedCents(txs, 'payfirst', monthStart(today.slice(0, 7)));
  const notSpent = wishSummary(wishes, today).notSpentCents;

  const targetSelect = (value: SaveTarget, onChange: (t: SaveTarget) => void) =>
    options.length > 1 ? (
      <Select
        label="¿A dónde va?"
        value={targetKey(value)}
        onChange={(e) => onChange(targetFromKey(e.target.value, goals))}
        options={options}
      />
    ) : null;

  if (!options.length)
    return (
      <div className="space-y-4">
        <PageHeader title="Ahorro automático" subtitle="Ahorra sin pensarlo." back />
        <Card className="space-y-3 text-center">
          <PiggyBank className="mx-auto h-10 w-10 text-accent-600" strokeWidth={1.5} aria-hidden />
          <p className="font-semibold text-ink">Primero, un lugar para tu ahorro</p>
          <p className="text-sm text-muted">
            Lo que apartes se va a una cuenta de ahorro o a una meta. Crea una cuenta “Ahorro” con
            un toque (luego le cambias el nombre).
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            <Button
              onClick={() =>
                void saveDoc(
                  'accounts',
                  newAccount({ name: 'Ahorro', type: 'savings' }),
                  'Cuenta de ahorro creada',
                )
              }
            >
              Crear cuenta de ahorro
            </Button>
            <Link
              to="/metas"
              className="inline-flex h-11 items-center px-3 font-semibold text-accent-700"
            >
              Crear una meta
            </Link>
          </div>
        </Card>
      </div>
    );

  return (
    <div className="space-y-4">
      <PageHeader
        title="Ahorro automático"
        subtitle="Apartar sin pensarlo es la forma más fácil de ahorrar."
        back
      />

      <Card className="space-y-3">
        <CardTitle>
          <span className="flex items-center gap-2">
            <Wallet className="h-5 w-5 text-accent-600" strokeWidth={1.75} aria-hidden /> Págate
            primero
          </span>
        </CardTitle>
        <Toggle
          label="Apartar en cuanto me entra dinero"
          description="Primero tu ahorro, luego lo demás. Te avisamos y lo puedes deshacer."
          checked={pf.enabled}
          onChange={(on) =>
            set({
              payFirst: {
                ...pf,
                ...pfTarget,
                pct: !pf.since && splitSave ? splitSave : pf.pct,
                enabled: on,
                since: on ? (pf.since && pf.enabled ? pf.since : today) : pf.since,
              },
            })
          }
        />
        {pf.enabled && (
          <>
            <div>
              <p className="mb-1.5 text-sm font-medium text-ink">
                ¿Cuánto apartas de cada ingreso?
              </p>
              <div className="flex flex-wrap gap-2">
                {pcts.map((p) => (
                  <Chip
                    key={p}
                    active={pf.pct === p}
                    onClick={() => set({ payFirst: { ...pf, pct: p } })}
                  >
                    {p} %{p === splitSave ? ' (tu reparto)' : ''}
                  </Chip>
                ))}
              </div>
            </div>
            <MoneyInput
              label="Solo de ingresos de"
              value={pf.minIncomeCents}
              onChange={(v) => set({ payFirst: { ...pf, minIncomeCents: v } })}
              hint="Para no apartar de cada venta chiquita. Pon $0 para apartar de todo."
            />
            {targetSelect(pfTarget, (t) => set({ payFirst: { ...pf, ...t } }))}
            <p className="text-sm text-muted">
              Ejemplo: te cae tu quincena de $8,000 → apartamos{' '}
              <Money
                cents={Math.round((800_000 * pf.pct) / 100)}
                className="font-semibold text-ink"
              />
              .
              {payFirstMonth > 0 && (
                <>
                  {' '}
                  Este mes llevas{' '}
                  <Money cents={payFirstMonth} className="font-semibold text-income" /> apartados.
                </>
              )}
            </p>
          </>
        )}
      </Card>

      <Card className="space-y-3">
        <CardTitle>
          <span className="flex items-center gap-2">
            <Coins className="h-5 w-5 text-accent-600" strokeWidth={1.75} aria-hidden /> Alcancía de
            redondeo
          </span>
        </CardTitle>
        <Toggle
          label="Redondear mis gastos"
          description="Cada gasto se redondea y la diferencia se junta en tu alcancía."
          checked={ru.enabled}
          onChange={(on) =>
            set({
              roundUp: {
                ...ru,
                ...ruTarget,
                enabled: on,
                since: on ? (ru.since && ru.enabled ? ru.since : today) : ru.since,
              },
            })
          }
        />
        {ru.enabled && (
          <>
            <div>
              <p className="mb-1.5 text-sm font-medium text-ink">Redondear a</p>
              <div className="flex flex-wrap gap-2">
                {ROUND_UP_STEPS.map((st) => (
                  <Chip
                    key={st}
                    active={ru.step === st}
                    onClick={() => set({ roundUp: { ...ru, step: st } })}
                  >
                    ${st}
                  </Chip>
                ))}
              </div>
              <p className="mt-1.5 text-sm text-muted">
                Un café de $43 → ${43 + roundUpOf(4300, ru.step) / 100}: $
                {roundUpOf(4300, ru.step) / 100} a tu alcancía.
              </p>
            </div>
            {targetSelect(ruTarget, (t) => set({ roundUp: { ...ru, ...t } }))}
            <div className="rounded-2xl bg-surface-2 p-3">
              <p className="text-sm text-muted">
                {round.count === 0
                  ? 'Desde hoy, cada gasto que anotes se redondea aquí.'
                  : `En tu alcancía (${round.count} ${round.count === 1 ? 'gasto redondeado' : 'gastos redondeados'})`}
              </p>
              <p className="text-2xl font-bold text-ink">
                <Money cents={round.pendingCents} />
              </p>
              {round.movedCents > 0 && (
                <p className="text-xs text-muted">
                  Ya mandaste <Money cents={round.movedCents} /> a tu ahorro.
                </p>
              )}
              {round.pendingCents > 0 && (
                <Button className="mt-2" size="sm" onClick={() => void moveRoundUp()}>
                  <span>
                    Apartar <Money cents={round.pendingCents} /> ahora
                  </span>
                </Button>
              )}
            </div>
          </>
        )}
      </Card>

      <Card className="space-y-2">
        <CardTitle>
          <span className="flex items-center gap-2">
            <PiggyBank className="h-5 w-5 text-accent-600" strokeWidth={1.75} aria-hidden /> Lo que
            te sobró del mes
          </span>
        </CardTitle>
        <Toggle
          label="Al empezar el mes, proponerme apartarlo"
          description="Si te sobró dinero el mes pasado, en Inicio te digo cuánto y lo mandas a tu ahorro con un toque."
          checked={saving.leftover}
          onChange={(on) => set({ leftover: on })}
        />
      </Card>

      <Link to="/deseos" className="block">
        <Card className="flex items-center gap-3 transition hover:border-accent-300">
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-ink">Lista de deseos y lo que no compré</p>
            <p className="text-sm text-muted">
              {notSpent > 0 ? (
                <>
                  Llevas <Money cents={notSpent} className="font-semibold text-income" /> que
                  decidiste no comprar.
                </>
              ) : (
                'Espera unos días antes de comprar.'
              )}
            </p>
          </div>
          <ArrowRight className="h-5 w-5 text-muted" />
        </Card>
      </Link>

      <Tip>
        Lo que apartas se registra como un traspaso a tu cuenta de ahorro o a tu meta, así tus
        números siguen cuadrando.{' '}
        <Link to="/aprende/ahorro-automatico" className="font-semibold text-accent-700">
          ¿Por qué funciona?
        </Link>
      </Tip>
    </div>
  );
}

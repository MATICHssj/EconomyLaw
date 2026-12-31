import { useState } from 'react';
import { CheckCircle2, Circle } from 'lucide-react';
import {
  newId,
  todayISO,
  FUND_TAG,
  type Household,
  type HouseholdMonth,
  type Transaction,
} from '@fina/core';
import { commitWithUndo, defaultAccountId } from '@/lib/actions';
import { updateHousehold } from '@/lib/household';
import {
  Button,
  Card,
  CardTitle,
  Input,
  Money,
  MoneyInput,
  Select,
  Sheet,
  cx,
} from '@/components/ui';

type Mode = Household['splitMode'];

/** Las formas más comunes en que las parejas organizan su dinero. */
export const MODES: Array<{ value: Mode; title: string; text: string }> = [
  {
    value: 'equal',
    title: 'Mitad y mitad',
    text: 'Cada quien lo suyo; lo compartido (renta, súper, servicios) se divide 50/50.',
  },
  {
    value: 'income',
    title: 'Según lo que gana cada quien',
    text: 'Quien gana más pone más de lo compartido, en proporción a su ingreso.',
  },
  {
    value: 'custom',
    title: 'Nuestros porcentajes',
    text: 'Ustedes deciden: 60/40, 70/30… para lo compartido.',
  },
  {
    value: 'one_provider',
    title: 'Una persona pone el dinero',
    text: 'Quien aporta cubre los gastos de la casa. Si el otro paga algo de la casa, se le regresa.',
  },
  {
    value: 'pooled',
    title: 'Todo es de los dos',
    text: 'Todo el dinero es común y de uso libre. No se llevan cuentas de quién le debe a quién.',
  },
  {
    value: 'fund',
    title: 'Fondo común',
    text: 'Cada quien pone una cantidad al mes a un fondo, y de ahí salen los gastos compartidos.',
  },
];

export function modeLabel(m: Mode): string {
  return MODES.find((x) => x.value === m)?.title ?? 'Mitad y mitad';
}

/** "¿Cómo se organizan con el dinero?": elegir el modo y sus datos. */
export function MoneyArrangement({
  household,
  names,
}: {
  household: Household;
  names: (uid: string) => string;
}) {
  const save = (patch: Parameters<typeof updateHousehold>[1]) =>
    void updateHousehold(household.id, patch);
  return (
    <Card className="space-y-3">
      <CardTitle>¿Cómo se organizan con el dinero?</CardTitle>
      <div className="space-y-2" role="radiogroup" aria-label="Forma de organizarse">
        {MODES.map((m) => {
          const on = household.splitMode === m.value;
          return (
            <button
              key={m.value}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => save({ splitMode: m.value })}
              className={cx(
                'flex w-full items-start gap-3 rounded-xl border p-3 text-left transition',
                on
                  ? 'border-accent-500 bg-accent-50 dark:bg-accent-950/40'
                  : 'border-line hover:bg-surface-2',
              )}
            >
              {on ? (
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-accent-600" />
              ) : (
                <Circle className="mt-0.5 h-5 w-5 shrink-0 text-line" />
              )}
              <span>
                <span className="block font-semibold text-ink">{m.title}</span>
                <span className="text-sm text-muted">{m.text}</span>
              </span>
            </button>
          );
        })}
      </div>

      {household.splitMode === 'income' &&
        household.members.map((m) => (
          <MoneyInput
            key={m}
            label={`Ingreso de ${names(m)} al mes`}
            value={household.weights[m] ?? 0}
            onChange={(v) => save({ weights: { ...household.weights, [m]: v } })}
          />
        ))}

      {household.splitMode === 'custom' && (
        <div className="grid grid-cols-2 gap-3">
          {household.members.map((m) => (
            <Input
              key={m}
              label={`% de ${names(m)}`}
              inputMode="numeric"
              value={String(household.weights[m] ?? 50)}
              onChange={(e) =>
                save({
                  weights: {
                    ...household.weights,
                    [m]: Math.min(100, Math.max(0, Number(e.target.value) || 0)),
                  },
                })
              }
            />
          ))}
        </div>
      )}

      {household.splitMode === 'one_provider' && (
        <>
          <Select
            label="¿Quién pone el dinero?"
            value={household.providerUid ?? household.members[0] ?? ''}
            onChange={(e) => save({ providerUid: e.target.value })}
            options={household.members.map((m) => ({ value: m, label: names(m) }))}
          />
          <MoneyInput
            label="Apoyo mensual para la otra persona (opcional)"
            value={household.allowanceCents ?? 0}
            onChange={(v) => save({ allowanceCents: v })}
            hint="Lo que le da cada mes para sus gastos. Te lo recordamos."
          />
        </>
      )}

      {household.splitMode === 'fund' && (
        <div className="space-y-2">
          <p className="text-sm text-muted">¿Cuánto pone cada quien al mes?</p>
          {household.members.map((m) => (
            <MoneyInput
              key={m}
              label={names(m)}
              value={household.fundTargets?.[m] ?? 0}
              onChange={(v) => save({ fundTargets: { ...household.fundTargets, [m]: v } })}
            />
          ))}
        </div>
      )}

      <p className="rounded-xl bg-surface-2 p-3 text-sm text-muted">
        En todos los casos, lo que anotas como <b>“Solo mío”</b> es privado. Solo se reparte lo que
        marcas <b>“De los dos”</b> o <b>“De mi pareja”</b> al anotar.
      </p>
    </Card>
  );
}

/** Resumen del mes según el modo: quién pagó, a quién le toca y cómo quedar a mano. */
export function HouseholdSummary({
  household,
  month: m,
  names,
  uid,
}: {
  household: Household;
  month: HouseholdMonth;
  names: (uid: string) => string;
  uid: string | undefined;
}) {
  const [contrib, setContrib] = useState(false);
  return (
    <>
      <p className="text-sm text-muted">
        Gastos compartidos: <Money cents={m.totalSharedCents} className="font-semibold text-ink" />{' '}
        · {modeLabel(household.splitMode).toLowerCase()}
      </p>

      {m.fund ? (
        <>
          <div className="mt-3 grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl bg-surface-2 p-2">
              <div className="text-xs text-muted">Aportado</div>
              <Money cents={m.fund.contributedCents} className="font-bold text-ink" />
            </div>
            <div className="rounded-xl bg-surface-2 p-2">
              <div className="text-xs text-muted">Utilizado</div>
              <Money cents={m.fund.spentCents} className="font-bold text-ink" />
            </div>
            <div className="rounded-xl bg-surface-2 p-2">
              <div className="text-xs text-muted">Queda</div>
              <Money
                cents={m.fund.balanceCents}
                className={cx(
                  'font-bold',
                  m.fund.balanceCents < 0 ? 'text-rose-600' : 'text-income',
                )}
              />
            </div>
          </div>
          <div className="mt-3 space-y-2">
            {m.fund.byMember.map((x) => (
              <div
                key={x.uid}
                className="flex items-center justify-between rounded-xl bg-surface-2 p-3"
              >
                <span className="font-medium text-ink">{names(x.uid)}</span>
                <span className="text-right text-sm">
                  aportó <Money cents={x.contributedCents} className="font-semibold text-ink" />
                  {x.targetCents > 0 && (
                    <span className="block text-xs text-muted">
                      {x.missingCents > 0 ? (
                        <>
                          le faltan <Money cents={x.missingCents} />
                        </>
                      ) : (
                        'ya cumplió'
                      )}
                    </span>
                  )}
                </span>
              </div>
            ))}
          </div>
          <Button className="mt-3" block variant="soft" onClick={() => setContrib(true)}>
            Registrar mi aporte al fondo
          </Button>
          <ContributionSheet
            household={household}
            uid={uid}
            open={contrib}
            onClose={() => setContrib(false)}
          />
        </>
      ) : (
        <>
          <div className="mt-3 space-y-2">
            {m.members.map((x) => (
              <div
                key={x.uid}
                className="flex items-center justify-between rounded-xl bg-surface-2 p-3"
              >
                <span className="font-medium text-ink">{names(x.uid)}</span>
                <span className="text-right text-sm">
                  pagó <Money cents={x.paidCents} className="font-semibold text-ink" />
                  {household.splitMode !== 'pooled' && (
                    <span className="block text-xs text-muted">
                      le toca <Money cents={x.fairShareCents} />
                    </span>
                  )}
                </span>
              </div>
            ))}
          </div>
          {household.splitMode === 'pooled' ? (
            <p className="mt-3 text-sm text-muted">
              Todo es de los dos: aquí solo ven en qué se fue el dinero, sin deudas entre ustedes.
            </p>
          ) : m.settlement ? (
            <p className="mt-3 rounded-xl bg-accent-50 p-3 text-ink dark:bg-accent-950/50">
              Para quedar a mano: <b>{names(m.settlement.fromUid)}</b> le transfiere{' '}
              <Money cents={m.settlement.amountCents} className="font-bold" /> a{' '}
              <b>{names(m.settlement.toUid)}</b>.
            </p>
          ) : (
            <p className="mt-3 text-income">¡Están a mano!</p>
          )}
          {household.splitMode === 'one_provider' && (household.allowanceCents ?? 0) > 0 && (
            <p className="mt-2 text-sm text-muted">
              Apoyo mensual acordado: <Money cents={household.allowanceCents ?? 0} />.
            </p>
          )}
        </>
      )}
    </>
  );
}

function ContributionSheet({
  household,
  uid,
  open,
  onClose,
}: {
  household: Household;
  uid: string | undefined;
  open: boolean;
  onClose: () => void;
}) {
  const [amount, setAmount] = useState(0);
  const target = uid ? (household.fundTargets?.[uid] ?? 0) : 0;
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Aporte al fondo común"
      footer={
        <Button
          block
          disabled={!amount}
          onClick={async () => {
            const stamp = new Date().toISOString();
            const tx: Transaction = {
              id: newId(),
              kind: 'income',
              amountCents: amount,
              currency: 'MXN',
              amountMxnCents: amount,
              accountId: defaultAccountId(),
              toAccountId: null,
              categoryId: 'other_income',
              tags: [FUND_TAG],
              description: 'Aporte al fondo común',
              date: todayISO(),
              createdAt: stamp,
              updatedAt: stamp,
              source: 'app',
              status: 'cleared',
              reconciled: false,
              attachments: [],
              createdBy: uid,
            };
            await commitWithUndo(
              [{ space: 'household', col: 'transactions', before: null, after: tx }],
              'Aporte registrado',
            );
            setAmount(0);
            onClose();
          }}
        >
          Registrar
        </Button>
      }
    >
      <MoneyInput label="¿Cuánto pusiste?" value={amount} onChange={setAmount} autoFocus />
      {target > 0 && (
        <button
          type="button"
          className="mt-2 text-sm font-semibold text-accent-700"
          onClick={() => setAmount(target)}
        >
          Usar lo acordado (<Money cents={target} />)
        </button>
      )}
    </Sheet>
  );
}

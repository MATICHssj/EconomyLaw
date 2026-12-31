import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { ExternalLink, Hourglass, Plus, Trash2 } from 'lucide-react';
import {
  autoSavedCents,
  daysBetween,
  formatShortDate,
  todayISO,
  wishDaysLeft,
  wishSummary,
  type Wish,
} from '@fina/core';
import { deleteDoc } from '@/lib/actions';
import { defaultSaveTarget, hasSaveTarget, moveToSavings, saveTargetLabel } from '@/lib/saving';
import { useData, useDocs } from '@/stores/data';
import {
  Button,
  Card,
  CardTitle,
  EmptyState,
  IconButton,
  LinkButton,
  Money,
  PageHeader,
  ProgressBar,
  Select,
  Tip,
} from '@/components/ui';
import { WishSheet } from './WishSheet';
import { decideWish } from './wishActions';
import { useWorkTime } from './useWork';

const HOURS = [20, 30, 40, 45, 48, 55, 60];

export default function WishlistPage() {
  const wishes = useDocs('wishes');
  const txs = useData((s) => s.data.transactions);
  const accounts = useData((s) => s.data.accounts);
  const goals = useData((s) => s.data.goals);
  const settings = useData((s) => s.settings);
  const updateSettings = useData((s) => s.updateSettings);
  const work = useWorkTime();
  const today = todayISO();
  const [adding, setAdding] = useState(false);
  const s = useMemo(() => wishSummary(wishes, today), [wishes, today]);
  const moved = autoSavedCents(txs, 'notspent');
  const toMove = Math.max(0, s.notSpentCents - moved);
  const target = defaultSaveTarget(accounts, goals);
  const waitingOnly = s.waiting.filter((w) => w.readyOn > today);

  return (
    <div className="space-y-4">
      <PageHeader
        title="Lista de deseos"
        subtitle="Antes de comprar, espera unos días. Si todavía lo quieres, cómpralo sin culpa."
        back
      />

      <Card className="bg-emerald-50/70 dark:bg-emerald-950/30">
        <p className="text-sm text-muted">Lo que no compré</p>
        <p className="text-3xl font-bold text-ink">
          <Money cents={s.notSpentCents} />
        </p>
        <p className="text-sm text-muted">
          {s.skipped.length === 0
            ? 'Aquí se suma lo que decidas no comprar.'
            : `${s.skipped.length} ${s.skipped.length === 1 ? 'cosa' : 'cosas'} que decidiste no comprar`}
          {s.notSpentMonthCents > 0 && (
            <>
              {' '}
              · este mes <Money cents={s.notSpentMonthCents} />
            </>
          )}
        </p>
        {toMove > 0 &&
          (hasSaveTarget(target) ? (
            <Button
              className="mt-3"
              size="sm"
              variant="soft"
              onClick={() =>
                void moveToSavings({
                  amountCents: toMove,
                  target,
                  kind: 'notspent',
                  description: 'Ahorro: lo que no compré',
                })
              }
            >
              <span>
                Mandar <Money cents={toMove} /> a {saveTargetLabel(target, accounts, goals)}
              </span>
            </Button>
          ) : (
            <p className="mt-2 text-sm text-muted">
              Para apartarlo de verdad,{' '}
              <Link to="/metas" className="font-semibold text-accent-700">
                crea una meta de ahorro
              </Link>
              .
            </p>
          ))}
      </Card>

      <Button block onClick={() => setAdding(true)}>
        <Plus className="h-5 w-5" /> Agregar algo que quiero
      </Button>

      {s.ready.length > 0 && (
        <section className="space-y-2">
          <h2 className="px-1 text-sm font-semibold tracking-wide text-muted uppercase">
            Ya puedes decidir
          </h2>
          {s.ready.map((w) => (
            <WishCard key={w.id} wish={w} today={today} hoursLabel={work.label(w.priceCents)} />
          ))}
        </section>
      )}

      {waitingOnly.length > 0 && (
        <section className="space-y-2">
          <h2 className="px-1 text-sm font-semibold tracking-wide text-muted uppercase">
            Esperando
          </h2>
          {waitingOnly.map((w) => (
            <WishCard key={w.id} wish={w} today={today} hoursLabel={work.label(w.priceCents)} />
          ))}
        </section>
      )}

      {s.waiting.length === 0 && (
        <Card>
          <EmptyState
            emoji="i:gift"
            title="Tu lista está vacía"
            text="¿Viste algo que quieres? Anótalo aquí en vez de comprarlo al momento. En unos días te pregunto si todavía lo quieres."
          />
        </Card>
      )}

      {s.skipped.length > 0 && (
        <Card>
          <CardTitle>Decidiste no comprar</CardTitle>
          <ul className="divide-y divide-line">
            {s.skipped.map((w) => (
              <li key={w.id} className="flex items-center gap-2 py-2">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-ink">{w.name}</p>
                  <p className="text-xs text-muted">
                    {w.impulse ? 'En “¿Me lo compro?”' : 'Después de esperar'} ·{' '}
                    {formatShortDate(w.decidedOn ?? w.addedOn)}
                  </p>
                </div>
                <Money cents={w.priceCents} className="font-semibold text-income" />
                <IconButton
                  label={`Borrar ${w.name}`}
                  onClick={() => void deleteDoc('wishes', w.id, 'Borrado')}
                >
                  <Trash2 className="h-4 w-4" />
                </IconButton>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {s.bought.length > 0 && (
        <details className="rounded-2xl border border-line bg-surface p-4">
          <summary className="cursor-pointer font-semibold text-ink">
            Lo que compraste ({s.bought.length})
          </summary>
          <ul className="mt-2 divide-y divide-line">
            {s.bought.map((w) => (
              <li key={w.id} className="flex items-center justify-between gap-2 py-2 text-sm">
                <span className="truncate text-ink">{w.name}</span>
                <span className="text-muted">
                  <Money cents={w.priceCents} /> · {formatShortDate(w.decidedOn ?? w.addedOn)}
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}

      <Card className="space-y-2">
        <CardTitle>Horas de trabajo</CardTitle>
        {work.income > 0 ? (
          <>
            <p className="text-sm text-muted">
              Con lo que ganas (<Money cents={work.income} /> al mes) cada hora de tu trabajo vale{' '}
              <Money cents={work.hourly} className="font-semibold text-ink" />.
            </p>
            <Select
              label="¿Cuántas horas trabajas a la semana?"
              value={String(work.hours)}
              onChange={(e) =>
                void updateSettings({
                  saving: { ...settings.saving, workHoursPerWeek: Number(e.target.value) },
                })
              }
              options={HOURS.map((h) => ({
                value: String(h),
                label: h === 48 ? '48 horas (jornada completa)' : `${h} horas`,
              }))}
            />
          </>
        ) : (
          <p className="text-sm text-muted">
            Pon cuánto ganas y te digo cuántas horas de trabajo cuesta cada cosa.{' '}
            <LinkButton to="/ingresos" size="sm" variant="ghost">
              Poner mis ingresos
            </LinkButton>
          </p>
        )}
      </Card>

      <Tip>
        ¿Dudas si comprar algo ahora mismo? Usa{' '}
        <Link to="/herramientas/me-lo-compro" className="font-semibold text-accent-700">
          ¿Me lo compro?
        </Link>{' '}
        y te digo si te alcanza sin descuidar tus pagos.
      </Tip>

      <WishSheet open={adding} onClose={() => setAdding(false)} />
    </div>
  );
}

function WishCard({
  wish,
  today,
  hoursLabel,
}: {
  wish: Wish;
  today: string;
  hoursLabel: string | null;
}) {
  const left = wishDaysLeft(wish, today);
  const total = Math.max(1, daysBetween(wish.addedOn, wish.readyOn));
  const passed = Math.min(total, daysBetween(wish.addedOn, today));
  const ready = left === 0;
  return (
    <Card className="space-y-2">
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-50 text-accent-700 dark:bg-accent-950/60 dark:text-accent-200">
          <Hourglass className="h-5 w-5" strokeWidth={1.75} aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-ink">{wish.name}</p>
          <p className="text-sm text-muted">
            <Money cents={wish.priceCents} className="font-semibold text-ink" />
            {hoursLabel && <> · {hoursLabel}</>}
          </p>
          <p className="text-xs text-muted">
            {ready
              ? `Lo quieres desde hace ${Math.max(1, daysBetween(wish.addedOn, today))} días. ¿Todavía lo quieres?`
              : left === 1
                ? 'Mañana ya puedes decidir'
                : `Faltan ${left} días para decidir`}
          </p>
        </div>
        {wish.link && (
          <a
            href={wish.link}
            target="_blank"
            rel="noreferrer noopener"
            aria-label={`Abrir la tienda de ${wish.name}`}
            className="p-2 text-muted hover:text-ink"
          >
            <ExternalLink className="h-4 w-4" />
          </a>
        )}
      </div>
      {!ready && <ProgressBar value={(passed / total) * 100} label={`Espera de ${wish.name}`} />}
      <div className="flex flex-wrap gap-2">
        {ready && (
          <Button size="sm" onClick={() => void decideWish(wish, 'bought')}>
            Sí, lo compro
          </Button>
        )}
        <Button
          size="sm"
          variant={ready ? 'soft' : 'ghost'}
          onClick={() => void decideWish(wish, 'skipped')}
        >
          Ya no lo quiero
        </Button>
        {!ready && (
          <Button
            size="sm"
            variant="ghost"
            onClick={() => void deleteDoc('wishes', wish.id, 'Quitado de tu lista')}
          >
            Quitar
          </Button>
        )}
      </div>
    </Card>
  );
}

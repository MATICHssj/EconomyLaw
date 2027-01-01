import { useWide } from '@/lib/useWide';
import { useFeatures } from '@/lib/features';
import { Bug, CalendarDays, Search } from 'lucide-react';
import { CatIcon, EmojiIcon } from '@/components/icons';
import { Link } from 'react-router';
import { ArrowRight, ChevronDown, Eye, EyeOff, Sparkles, X } from 'lucide-react';
import {
  addDays,
  BRAND,
  formatLongDate,
  formatMoney,
  percent,
  topEntries,
  tripStatus,
  tripSummary,
  untilNextIncome,
  untilNextMoney,
} from '@fina/core';
import { PersonalPanel, useCategoryMap, useFinance, useMoneyDocs } from '@/lib/finance';
import { useData } from '@/stores/data';
import { useSession } from '@/stores/session';
import { toast, useUI } from '@/stores/ui';
import { DemoNotice } from './DemoNotice';
import {
  Badge,
  Button,
  Card,
  CardTitle,
  IconButton,
  LinkButton,
  Money,
  ProgressBar,
  cx,
} from '@/components/ui';
import { QuickCaptureBar } from '@/features/capture/QuickCaptureBar';
import { TransactionRow } from '@/features/transactions/TransactionRow';
import { PanelSwitch, useHomePanel } from '@/features/household/SpaceSwitcher';
import { useMissions } from '@/features/academy/missions';
import { CouplePanel } from '@/features/household/CouplePage';
import { CoupleCard } from '@/features/household/CoupleCard';
import { TodayShareCard } from '@/features/household/TodayShare';
import { BackupReminder } from '@/components/BackupReminder';
import { DuplicatesCard } from '@/components/DuplicatesCard';
import { MyNumbers, MyShortcuts } from './MyNumbers';
import { PinnedSheets } from '@/features/sheets/SheetSummary';
import { KeyNumbers } from './KeyNumbers';
import { MonthCloseCard } from './HomeExtras';
import { PaySplitHomeCard } from '@/features/paysplit/PaySplitHomeCard';
import { RoundUpCard, WishReadyCard } from '@/features/saving/SavingCards';
import { useInsights, type Insight } from './insights';
import { ALERTS_SHOWN, HIDE_DAYS, useHiddenInsights, visibleInsights } from './hiddenInsights';
import { Fragment, useEffect, useMemo, useState, type ReactNode } from 'react';
import { homeSections, type HomeSectionId } from '@fina/core';
import { Pencil, SlidersHorizontal } from 'lucide-react';
import { HomeEditor } from './HomeEditor';
import { SimpleHome } from './SimpleHome';
import { scheduleLocalReminders } from '@/lib/notifications';

function greeting(): string {
  const h = new Date().getHours();
  if (h < 12) return 'Buenos días';
  if (h < 19) return 'Buenas tardes';
  return 'Buenas noches';
}

/** En computadora, lo que se consulta de reojo va en la columna de la derecha. */
const SIDE: ReadonlySet<HomeSectionId> = new Set<HomeSectionId>([
  'perDay',
  'alerts',
  'nextStep',
  'savings',
  'trip',
  'ant',
  'assistant',
]);

/** En el teléfono, lo que se consulta de vez en cuando queda tras "Ver más". */
const LATER: ReadonlySet<HomeSectionId> = new Set<HomeSectionId>([
  'nextStep',
  'trip',
  'topCategories',
  'ant',
  'assistant',
]);
/** Si tú acomodaste Inicio, se ven de entrada las primeras de tu lista. */
const MINE_SHOWN = 7;
const MORE_KEY = 'fina:home-more';
const readMore = () => {
  try {
    return localStorage.getItem(MORE_KEY) === '1';
  } catch {
    return false;
  }
};

export function HomePage() {
  return (
    <PersonalPanel.Provider value>
      <HomeContent />
    </PersonalPanel.Provider>
  );
}

function HomeContent() {
  const household = useData((s) => s.household);
  const [panel, setPanel] = useHomePanel();
  const f = useFinance();
  const profile = useData((s) => s.profile);
  const settings = useData((s) => s.settings);
  const updateSettings = useData((s) => s.updateSettings);
  const on = useFeatures();
  const user = useSession((s) => s.user);
  const txs = useData((s) => s.data.transactions);
  const mine = useMoneyDocs().transactions;
  // La lista muestra el movimiento original; aquí solo se decide cuáles son tuyos.
  const mineIds = useMemo(
    () => new Set(mine.filter((t) => t.myShareCents !== 0).map((t) => t.id)),
    [mine],
  );
  const catMap = useCategoryMap();
  const openCapture = useUI((s) => s.openCapture);
  const { next, progress } = useMissions();
  const hiddenAlerts = useHiddenInsights((s) => s.hidden);
  const insights = visibleInsights(useInsights(f), hiddenAlerts, f.today);
  const [allAlerts, setAllAlerts] = useState(false);
  const name = (profile?.name || user?.name || '').split(' ')[0];
  const organized = on('budgets');
  // Android: reprograma los avisos locales (pagos de tarjeta, recurrentes) sin depender del servidor.
  useEffect(() => {
    void scheduleLocalReminders(f, settings.notifications.cardDueDaysBefore).catch(() => {});
  }, [f, settings.notifications.cardDueDaysBefore]);

  const recent = txs
    .filter((t) => mineIds.has(t.id))
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
    .slice(0, 5);
  const top = topEntries(f.monthSummary.byCategory, 5);
  const topMax = top[0]?.[1] ?? 1;

  const wide = useWide(1200);
  const [editing, setEditing] = useState(false);
  const [more, setMore] = useState(readMore);

  if (settings.simpleMode)
    return (
      <div className="space-y-4">
        <DemoNotice />
        <SimpleHome />
      </div>
    );

  const sections: Record<HomeSectionId, ReactNode> = {
    numbers: <>{(f.txCount > 0 || f.hasAccounts) && <KeyNumbers />}</>,
    capture: (
      <>
        <QuickCaptureBar />
        {f.txCount === 0 && (
          <Card className="bg-gradient-to-br from-accent-600 to-accent-800 text-white">
            <h2 className="text-xl font-bold">¡Bienvenido a {BRAND.appName}!</h2>
            <p className="mt-1 text-white/85">
              Escribe arriba tu primer gasto, por ejemplo <b>“galleta 30”</b>. Yo adivino la
              categoría, la cuenta y la fecha.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button variant="secondary" onClick={() => openCapture('café 45')}>
                Probar con “café 45”
              </Button>
            </div>
          </Card>
        )}
      </>
    ),
    shortcuts: <MyShortcuts />,
    metrics: <MyNumbers f={f} />,
    sheets: on('trackers') ? <PinnedSheets /> : null,
    savings: (
      <>
        <PaySplitHomeCard />
        <MonthCloseCard />
        {on('wishlist') && <WishReadyCard />}
        <RoundUpCard />
      </>
    ),
    perDay: (
      <>
        {f.hasAccounts &&
          f.available > 0 &&
          f.nextPayday &&
          (organized || f.monthSummary.incomeCents > 0) && (
            <Card className="flex items-center gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                <CalendarDays className="h-6 w-6" strokeWidth={1.75} aria-hidden />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm text-muted">
                  Disponible al día{' '}
                  {f.nextIncome
                    ? untilNextIncome(f.nextIncome, f.incomeSourcesCount > 1)
                    : untilNextMoney(profile?.persona, f.nextPayday, profile?.payday)}
                </p>
                <p className="text-2xl font-bold text-ink">
                  <Money cents={f.safe.perDayCents} />
                  <span className="text-base font-medium text-muted">
                    {' '}
                    /día · {f.safe.days} días
                  </span>
                </p>
                {f.committed > 0 && (
                  <p className="text-xs text-muted">
                    Ya apartamos <Money cents={f.committed} /> para tus pagos pendientes.
                  </p>
                )}
              </div>
            </Card>
          )}

        {!f.nextPayday && f.incomeBaseCents > 0 && (
          <Link to="/ingresos" className="block">
            <Card className="flex items-center gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                <CalendarDays className="h-6 w-6" strokeWidth={1.75} aria-hidden />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm text-muted">Tu ingreso varía: vive con tu base</p>
                <p className="text-2xl font-bold text-ink">
                  <Money cents={Math.round(f.incomeBaseCents / 30)} />
                  <span className="text-base font-medium text-muted"> /día</span>
                </p>
                <p className="text-xs text-muted">
                  Con lo de un mes flojo (<Money cents={f.incomeBaseCents} />
                  ). Lo que caiga de más, apártalo.
                </p>
              </div>
            </Card>
          </Link>
        )}
      </>
    ),
    alerts: (
      <>
        {insights.length > 0 && (
          <div className="space-y-2">
            {(allAlerts ? insights : insights.slice(0, ALERTS_SHOWN)).map((i) => (
              <InsightCard key={i.id} insight={i} today={f.today} />
            ))}
            {insights.length > ALERTS_SHOWN && (
              <button
                type="button"
                aria-expanded={allAlerts}
                onClick={() => setAllAlerts((v) => !v)}
                className="flex w-full items-center justify-center gap-1 rounded-xl py-2 text-sm font-semibold text-muted hover:text-ink"
              >
                {allAlerts
                  ? 'Ver menos avisos'
                  : `Ver ${insights.length - ALERTS_SHOWN} ${insights.length - ALERTS_SHOWN === 1 ? 'aviso' : 'avisos'} más`}
                <ChevronDown
                  className={cx('h-4 w-4 transition', allAlerts && 'rotate-180')}
                  aria-hidden
                />
              </button>
            )}
          </div>
        )}
        <DuplicatesCard />
        <BackupReminder />
      </>
    ),
    nextStep: (
      <>
        {/* Sin movimientos, la bienvenida ya dice cuál es el primer paso. */}
        {next && f.txCount > 0 && (
          <Card className="border-accent-200 bg-accent-50/60 dark:border-accent-900 dark:bg-accent-950/30">
            <div className="flex items-center gap-3">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-accent-100 text-accent-700 dark:bg-accent-900/60 dark:text-accent-200">
                <EmojiIcon emoji={next.emoji} className="h-6 w-6" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold tracking-wide text-accent-700 uppercase dark:text-accent-300">
                  Tu siguiente paso · {Math.round(progress * 100)} %
                </p>
                <p className="font-semibold text-ink">{next.title}</p>
                <p className="text-sm text-muted">{next.text}</p>
              </div>
            </div>
            <div className="mt-3 flex items-center gap-3">
              <ProgressBar value={progress * 100} className="flex-1" label="Progreso de misiones" />
              {next.to.includes('capture') ? (
                <Button size="sm" onClick={() => openCapture()}>
                  {next.cta}
                </Button>
              ) : (
                <LinkButton to={next.to} size="sm" variant="primary">
                  {next.cta}
                </LinkButton>
              )}
            </div>
          </Card>
        )}
      </>
    ),
    couple: (
      <>
        <TodayShareCard />
      </>
    ),
    trip: (
      <>
        <TripHomeCard />
      </>
    ),
    topCategories: (
      <>
        {top.length > 0 && (
          <Card>
            <CardTitle
              action={
                organized ? (
                  <Link to="/reportes" className="text-sm font-semibold text-accent-600">
                    Reportes
                  </Link>
                ) : undefined
              }
            >
              ¿En qué se te va?
            </CardTitle>
            <ul className="space-y-3">
              {top.map(([catId, amount]) => {
                const c = catMap.get(catId);
                return (
                  <li key={catId}>
                    <Link
                      to={`/movimientos?cat=${catId}&from=${f.month}-01&to=${f.today}`}
                      className="block rounded-lg"
                      aria-label={`Ver gastos de ${c?.name ?? 'Otros'}`}
                    >
                      <div className="mb-1 flex items-center justify-between text-sm">
                        <span className="flex items-center gap-2 font-medium text-ink">
                          <CatIcon category={c} size="sm" /> {c?.name ?? 'Otros'}
                        </span>
                        <span className="text-muted">
                          <Money cents={amount} className="font-semibold text-ink" /> ·{' '}
                          {percent(amount, f.monthSummary.spentCents)} %
                        </span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-surface-2">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${(amount / topMax) * 100}%`,
                            background: c?.color ?? 'var(--a-500)',
                          }}
                        />
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </Card>
        )}
      </>
    ),
    ant: (
      <>
        {f.ant.count >= 3 && (
          <Card className="flex items-center gap-4">
            <div
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300"
              aria-hidden
            >
              <Bug className="h-6 w-6" strokeWidth={1.75} />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm text-muted">Tus gastos hormiga del mes</p>
              <p className="text-xl font-bold text-ink">
                <Money cents={f.ant.totalCents} />{' '}
                <span className="text-base font-medium text-muted">
                  = {f.ant.equivalence.qty} {f.ant.equivalence.label}
                </span>
              </p>
              <p className="text-xs text-muted">
                {f.ant.count} compras de menos de $100.{' '}
                <Link className="font-semibold text-accent-600" to="/aprende/hormiga">
                  ¿Cómo bajarlos?
                </Link>
              </p>
            </div>
          </Card>
        )}
      </>
    ),
    recent: (
      <>
        {recent.length > 0 && (
          <Card className="p-2">
            <CardTitle
              className="px-2 pt-2"
              action={
                <Link to="/movimientos" className="text-sm font-semibold text-accent-600">
                  Ver todos
                </Link>
              }
            >
              Últimos movimientos
            </CardTitle>
            {recent.map((t) => (
              <TransactionRow key={t.id} tx={t} showDate />
            ))}
          </Card>
        )}
        {f.reviewCount > 0 && <Badge tone="warn">{f.reviewCount} por revisar</Badge>}
      </>
    ),
    assistant: (
      <>
        <Link
          to="/asistente"
          className="flex items-center gap-3 rounded-2xl border border-dashed border-line p-4 text-muted transition hover:border-accent-400 hover:text-ink"
        >
          <Sparkles className="h-5 w-5 text-accent-500" />
          <span className="flex-1">
            Pregúntale a {BRAND.assistantName}: “¿me alcanza para unos tenis de{' '}
            {formatMoney(180000)}
            ?”
          </span>
          <ArrowRight className="h-4 w-4" />
        </Link>
      </>
    ),
  };

  const shown = homeSections(settings.home)
    .filter((x) => !x.hidden)
    .map((x) => x.id);
  // En computadora, lo que pusiste antes que todo va en la columna principal, no a un lado.
  const lead = settings.home.order.length ? shown.findIndex((id) => !SIDE.has(id)) : 0;
  const onSide = (id: HomeSectionId, i: number) => i >= lead && SIDE.has(id);
  const later =
    wide || f.txCount < 10
      ? []
      : settings.home.order.length
        ? shown.slice(MINE_SHOWN)
        : shown.filter((id) => LATER.has(id));
  const toggleMore = () => {
    setMore(!more);
    try {
      localStorage.setItem(MORE_KEY, more ? '0' : '1');
    } catch {
      /* sin almacenamiento */
    }
  };
  const finishEditing = () => {
    setEditing(false);
    window.scrollTo(0, 0);
    toast('Listo: así queda tu Inicio', 'success');
  };

  return (
    <div className="space-y-4">
      <header className="flex items-center pt-1">
        <div className="min-w-0 flex-1">
          <p className="text-sm text-muted">{formatLongDate(f.today)}</p>
          <h1 className="text-2xl font-bold tracking-tight text-ink">
            {greeting()}
            {name ? `, ${name}` : ''}
          </h1>
        </div>
        <IconButton
          label="Buscar en Fina"
          onClick={() => useUI.getState().setPalette(true)}
          className="lg:hidden"
        >
          <Search className="h-5 w-5" />
        </IconButton>
        <IconButton
          label={settings.privacyMode ? 'Mostrar montos' : 'Ocultar montos (modo discreto)'}
          onClick={() => void updateSettings({ privacyMode: !settings.privacyMode })}
        >
          {settings.privacyMode ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
        </IconButton>
        {panel !== 'couple' || !household ? (
          <IconButton
            label="Personalizar Inicio"
            aria-pressed={editing}
            onClick={() => setEditing((v) => !v)}
            className={cx(editing && 'bg-accent-50 text-accent-700 dark:bg-accent-950/60')}
          >
            <Pencil className="h-5 w-5" />
          </IconButton>
        ) : null}
      </header>
      {!editing && <DemoNotice />}

      {household && <PanelSwitch value={panel} onChange={setPanel} />}
      {household && panel === 'couple' ? (
        <>
          <TodayShareCard />
          <CoupleCard />
          <CouplePanel />
        </>
      ) : editing ? (
        <HomeEditor sections={sections} onDone={finishEditing} />
      ) : (
        <>
          {wide ? (
            <div className="grid grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)] items-start gap-5">
              {[false, true].map((side) => (
                <div key={String(side)} className="space-y-4">
                  {shown
                    .filter((id, i) => onSide(id, i) === side)
                    .map((id) => (
                      <Fragment key={id}>{sections[id]}</Fragment>
                    ))}
                </div>
              ))}
            </div>
          ) : (
            <>
              {shown
                .filter((id) => !later.includes(id))
                .map((id) => (
                  <Fragment key={id}>{sections[id]}</Fragment>
                ))}
              {later.length > 0 && (
                <Button variant="secondary" block aria-expanded={more} onClick={toggleMore}>
                  {more ? 'Ver menos' : 'Ver más de Inicio'}
                  <ChevronDown
                    className={cx('h-4 w-4 transition', more && 'rotate-180')}
                    aria-hidden
                  />
                </Button>
              )}
              {more && later.map((id) => <Fragment key={id}>{sections[id]}</Fragment>)}
            </>
          )}

          <div className="flex flex-wrap justify-center gap-1">
            <Link
              to="/a-tu-modo"
              className="flex w-fit items-center gap-1.5 rounded-full px-3 py-2 text-sm text-muted transition hover:bg-surface-2 hover:text-ink"
            >
              <Sparkles className="h-4 w-4" aria-hidden />
              Fina a tu modo
            </Link>
            <button
              type="button"
              onClick={() => {
                setEditing(true);
                window.scrollTo(0, 0);
              }}
              className="flex w-fit items-center gap-1.5 rounded-full px-3 py-2 text-sm text-muted transition hover:bg-surface-2 hover:text-ink"
            >
              <SlidersHorizontal className="h-4 w-4" aria-hidden />
              Acomodar Inicio
            </button>
          </div>
        </>
      )}
    </div>
  );
}

/** Viaje en curso o el próximo (dentro de 60 días) con lo esencial. */
/** Un aviso de Inicio: lleva a donde se arregla y se puede ocultar unos días con la X. */
function InsightCard({ insight: i, today }: { insight: Insight; today: string }) {
  const body = (
    <>
      <EmojiIcon emoji={i.emoji} className="h-6 w-6 shrink-0 text-ink/70" />
      <div className="min-w-0 flex-1">
        <p className="font-semibold text-ink">{i.title}</p>
        {i.text && <p className="text-sm text-muted">{i.text}</p>}
      </div>
      {i.to && <ArrowRight className="h-4 w-4 shrink-0 text-muted" />}
    </>
  );
  const inner = 'flex min-w-0 flex-1 items-center gap-3 py-3 pl-3';
  return (
    <div
      className={cx(
        'flex items-center rounded-2xl border transition hover:brightness-[0.98]',
        i.tone === 'bad'
          ? 'border-rose-200 bg-rose-50 dark:border-rose-900 dark:bg-rose-950/40'
          : i.tone === 'warn'
            ? 'border-amber-200 bg-amber-50 dark:border-amber-900 dark:bg-amber-950/40'
            : i.tone === 'good'
              ? 'border-emerald-200 bg-emerald-50 dark:border-emerald-900 dark:bg-emerald-950/40'
              : 'border-line bg-surface',
      )}
    >
      {i.to ? (
        <Link to={i.to} className={inner}>
          {body}
        </Link>
      ) : (
        <div className={inner}>{body}</div>
      )}
      <button
        type="button"
        aria-label={`Ocultar este aviso: ${i.title}`}
        title={`Ocultar ${HIDE_DAYS} días`}
        onClick={() => {
          const store = useHiddenInsights.getState();
          store.hide(i.id, addDays(today, HIDE_DAYS), today);
          toast(`Aviso oculto por ${HIDE_DAYS} días`, 'success', [
            { label: 'Deshacer', onClick: () => store.unhide(i.id) },
          ]);
        }}
        className="m-1 grid h-10 w-10 shrink-0 place-items-center rounded-full text-muted hover:bg-black/5 hover:text-ink dark:hover:bg-white/10"
      >
        <X className="h-4 w-4" aria-hidden />
      </button>
    </div>
  );
}

function TripHomeCard() {
  const trips = useData((s) => s.data.trips);
  const transactions = useData((s) => s.data.transactions);
  const { today } = useFinance();
  const trip =
    trips.find((t) => !t.archived && tripStatus(t, today) === 'active') ??
    trips
      .filter((t) => !t.archived && tripStatus(t, today) === 'planning')
      .sort((a, b) => a.startDate.localeCompare(b.startDate))[0];
  if (!trip) return null;
  const s = tripSummary(trip, transactions, today);
  if (s.status === 'planning' && s.daysUntil > 60) return null;
  return (
    <Link to={`/viajes/${trip.id}`} className="block">
      <Card className="flex items-center gap-3 transition hover:border-accent-300">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-50 text-accent-700 dark:bg-accent-950/60 dark:text-accent-200">
          <EmojiIcon emoji={trip.icon} className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold text-ink">{trip.name}</p>
          <p className="text-sm text-muted">
            {s.status === 'active' ? (
              <>
                Día {s.dayNumber} de {s.days} · disponible hoy{' '}
                <Money cents={s.canSpendPerDayCents ?? 0} className="font-semibold text-ink" />
              </>
            ) : (
              <>
                {s.daysUntil === 1 ? 'Sales mañana' : `Faltan ${s.daysUntil} días`}
                {s.budgetCents > 0 && (
                  <>
                    {' '}
                    · presupuesto <Money cents={s.budgetCents} />
                  </>
                )}
              </>
            )}
          </p>
        </div>
        <ArrowRight className="h-5 w-5 text-muted" />
      </Card>
    </Link>
  );
}

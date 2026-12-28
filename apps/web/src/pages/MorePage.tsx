import { EmojiIcon, LEVEL_ICONS } from '@/components/icons';
import { FeedbackCard } from '@/components/FeedbackCard';
import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { ArrowRight, GraduationCap, Search, Settings } from 'lucide-react';
import { FEATURES, LEVEL_INFO, normalizeText, type FeatureId, type Level } from '@fina/core';
import { useData } from '@/stores/data';
import { useFeatures } from '@/lib/features';
import { useSession } from '@/stores/session';
import { Card, LinkButton, PageHeader } from '@/components/ui';
import { CloudSignInCard } from '@/components/CloudSignIn';
import { useMissions } from '@/features/academy/missions';
import { LESSONS, completedLessons } from '@/features/academy/lessons';
import { PATHS, savedPath } from '@/features/academy/guides';
import { getVisits } from '@/lib/navigation';

interface Tile {
  to: string;
  emoji: string;
  label: string;
  feature?: FeatureId;
  /** Otras palabras con las que se puede buscar. */
  keywords?: string;
}

/** Opciones de Ajustes que la gente busca por su nombre. */
const SETTINGS_SHORTCUTS: Array<{ label: string; to: string; keywords: string }> = [
  {
    label: 'Modo sencillo',
    to: '/inicio-a-tu-gusto',
    keywords: 'letras grandes facil botones simple',
  },
  { label: 'Tamaño de letra', to: '/ajustes#apariencia', keywords: 'letra grande chica leer ver' },
  {
    label: 'Tema claro u oscuro',
    to: '/ajustes#apariencia',
    keywords: 'oscuro noche color colores',
  },
  {
    label: 'Bloqueo con PIN',
    to: '/ajustes#seguridad',
    keywords: 'pin contraseña candado bloquear seguridad',
  },
  {
    label: 'Ocultar montos (modo discreto)',
    to: '/ajustes#seguridad',
    keywords: 'privacidad esconder ocultar discreto',
  },
  {
    label: 'Notificaciones y avisos',
    to: '/ajustes#notificaciones',
    keywords: 'avisos recordatorios alertas silencio',
  },
  {
    label: 'Respaldo y Excel',
    to: '/ajustes#datos',
    keywords: 'copia respaldo backup exportar excel restaurar',
  },
  {
    label: 'Reiniciar o borrar mis datos',
    to: '/ajustes#reiniciar',
    keywords: 'borrar reiniciar cero eliminar cuenta',
  },
  { label: 'Cambiar de nivel', to: '/ajustes#nivel', keywords: 'nivel basico organizado experto' },
  {
    label: 'Prender o apagar funciones',
    to: '/ajustes#funciones',
    keywords: 'funciones apagar prender activar',
  },
  {
    label: 'Tu nombre y qué te describe',
    to: '/ajustes#perfil',
    keywords: 'nombre perfil estudiante trabajo negocio',
  },
  {
    label: 'Tu cuenta y contraseña',
    to: '/ajustes#cuenta',
    keywords: 'correo contraseña sesion salir cuenta',
  },
  {
    label: 'Ponte al corriente (saldos)',
    to: '/ajustes#saldos',
    keywords: 'saldo cuanto tengo actualizar',
  },
];

const SECTIONS: Array<{ title: string; tiles: Tile[] }> = [
  {
    title: 'Tu dinero',
    tiles: [
      { to: '/pagos', emoji: 'i:calendarClock', label: 'Pagos pendientes', feature: 'payments' },
      { to: '/ingresos', emoji: 'i:salary', label: 'Tus ingresos', feature: 'income' },
      {
        to: '/reparto',
        emoji: 'i:chartPie',
        label: 'Reparte tu quincena',
        feature: 'paySplit',
        keywords: 'repartir dividir conceptos sobres quincena pago mamá ahorro inversión viajes otros',
      },
      {
        to: '/nomina',
        emoji: 'i:payslip',
        label: 'Recibo de nómina',
        feature: 'payroll',
        keywords: 'xml cfdi isr imss sueldo descuentos aguinaldo',
      },
      {
        to: '/debes',
        emoji: 'i:card',
        label: 'Lo que debes (meses y plazos)',
        feature: 'financing',
      },
      { to: '/viajes', emoji: 'i:luggage', label: 'Viajes', feature: 'trips' },
      { to: '/cuentas', emoji: '🏦', label: 'Cuentas', feature: 'accounts' },
      {
        to: '/bancos',
        emoji: 'i:transfer',
        label: 'Tus bancos y traspasos',
        feature: 'accounts',
        keywords: 'bancos apps panel dash traspasos mover dinero transferencias entre cuentas retiro cajero',
      },
      { to: '/tarjetas', emoji: '💳', label: 'Tus tarjetas y MSI', feature: 'creditCards' },
      {
        to: '/tarjetas/quien-debe',
        emoji: 'i:people',
        label: '¿Quién debe qué en tus tarjetas?',
        feature: 'creditCards',
        keywords: 'repartir tarjeta saldo pareja hijo familia abono viaje proyecto diferidos cuadrar',
      },
      {
        to: '/plazos',
        emoji: 'i:car',
        label: 'Compras a plazos (auto, casa…)',
        feature: 'financing',
      },
      { to: '/presupuesto', emoji: '🐷', label: 'Presupuesto', feature: 'budgets' },
      {
        to: '/recurrentes',
        emoji: '🔁',
        label: 'Recurrentes y suscripciones',
        feature: 'recurring',
      },
      { to: '/metas', emoji: '🎯', label: 'Metas de ahorro', feature: 'goals' },
      {
        to: '/ahorro',
        emoji: 'i:piggy',
        label: 'Ahorro automático',
        feature: 'autoSave',
        keywords: 'págate primero alcancía redondeo sobró sobrante',
      },
      {
        to: '/deseos',
        emoji: 'i:gift',
        label: 'Lista de deseos',
        feature: 'wishlist',
        keywords: 'lo que no gasté esperar antojo compras',
      },
      {
        to: '/cobros',
        emoji: 'i:alert',
        label: 'Cobros raros',
        feature: 'chargeAlerts',
        keywords: 'cobro doble fraude cargo desconocido subió precio aclaración',
      },
      {
        to: '/quincenas',
        emoji: 'i:calendar',
        label: 'Por quincena',
        keywords: 'quincena semana nómina pago a pago 15 días',
      },
      {
        to: '/etiquetas',
        emoji: 'i:tag',
        label: 'Por persona o cosa',
        feature: 'tags',
        keywords: 'etiquetas coche perro mamá hijo #',
      },
      {
        to: '/garantias',
        emoji: 'i:receipt',
        label: 'Garantías y tickets',
        feature: 'warranties',
        keywords: 'ticket factura foto garantía',
      },
      { to: '/reportes', emoji: '📊', label: 'Reportes', feature: 'reports' },
      { to: '/calendario', emoji: '🗓️', label: 'Calendario de pagos', feature: 'calendar' },
      { to: '/salud', emoji: '❤️', label: 'Salud financiera', feature: 'health' },
    ],
  },
  {
    title: 'Control total',
    tiles: [
      { to: '/deudas', emoji: '⛓️', label: 'Salir de deudas', feature: 'debts' },
      { to: '/personas', emoji: '🤝', label: 'Préstamos y compartidos', feature: 'loans' },
      { to: '/tandas', emoji: '🫙', label: 'Tandas', feature: 'tandas' },
      { to: '/inversiones', emoji: '📈', label: 'Inversiones', feature: 'investments' },
      { to: '/patrimonio', emoji: '🏛️', label: 'Patrimonio', feature: 'netWorth' },
      { to: '/proyeccion', emoji: '🔮', label: 'Proyección', feature: 'projection' },
      { to: '/sat', emoji: '🧾', label: 'SAT y deducibles', feature: 'sat' },
      { to: '/reglas', emoji: '⚙️', label: 'Reglas automáticas', feature: 'rules' },
    ],
  },
  {
    title: 'Conecta',
    tiles: [
      { to: '/whatsapp', emoji: '💬', label: 'WhatsApp', feature: 'whatsapp' },
      {
        to: '/hogar',
        emoji: '💑',
        label: 'Pareja / familia',
        feature: 'household',
        keywords: 'pareja familia hogar casa compartir compartimos cada quien lo suyo esposa esposo novia novio',
      },
      {
        to: '/hogar/juntos',
        emoji: 'i:people',
        label: 'Yo, mi pareja y los dos',
        feature: 'household',
        keywords: 'cuánto gasta cada uno juntos combinar panorama pareja',
      },
      {
        to: '/importar',
        emoji: '📥',
        label: 'Importar banco o tu Excel',
        feature: 'import',
        keywords: 'estado de cuenta excel hoja control gastos csv',
      },
      { to: '/asistente', emoji: '✨', label: 'Pregúntale a Fina', feature: 'assistant' },
    ],
  },
  {
    title: 'Herramientas',
    tiles: [
      { to: '/herramientas/gasolina', emoji: 'i:gas', label: 'Gasolina: ¿cuánto me dura?' },
      { to: '/herramientas/dividir', emoji: 'i:people', label: 'Dividir la cuenta' },
      { to: '/herramientas/aguinaldo', emoji: 'i:gift', label: 'Mi aguinaldo' },
      { to: '/herramientas/msi', emoji: 'i:card', label: '¿MSI o de contado?' },
      {
        to: '/herramientas/me-lo-compro',
        emoji: 'i:bag',
        label: '¿Me lo compro?',
        keywords: 'me alcanza comprar antojo',
      },
      {
        to: '/herramientas/afore',
        emoji: 'i:sprout',
        label: 'Mi retiro (Afore)',
        keywords: 'pensión jubilación retiro afore',
      },
    ],
  },
  {
    title: 'Aprende y configura',
    tiles: [
      { to: '/aprende', emoji: '🎓', label: 'Aprende', feature: 'academy' },
      { to: '/niveles', emoji: 'i:layers', label: 'Niveles y funciones' },
      {
        to: '/inicio-a-tu-gusto',
        emoji: 'i:sliders',
        label: 'Inicio a tu gusto',
        keywords: 'modo sencillo letras grandes acomodar ordenar ocultar widget',
      },
      { to: '/categorias', emoji: '🏷️', label: 'Categorías e íconos' },
      { to: '/ajustes', emoji: '⚙️', label: 'Ajustes' },
      { to: '/instalar', emoji: '📲', label: 'Instalar la app' },
    ],
  },
];

export default function MorePage() {
  const level: Level = useData((s) => s.profile?.level ?? 'basic');
  const user = useSession((s) => s.user);
  const mode = useSession((s) => s.mode);
  const { progress } = useMissions();
  const LevelIcon = LEVEL_ICONS[level];
  const on = useFeatures();
  const hidden = (Object.keys(FEATURES) as FeatureId[]).filter((f) => !on(f)).length;
  const [q, setQ] = useState('');
  const nq = normalizeText(q);
  // Aprende: la siguiente guía de tu ruta.
  const done = completedLessons();
  const path = PATHS[savedPath(level)];
  const pathDone = path.lessons.filter((id) => done.has(id)).length;
  const next = LESSONS.find((l) => l.id === path.lessons.find((id) => !done.has(id)));
  const allTiles = SECTIONS.flatMap((sec) => sec.tiles);
  // Lo que más abres (al menos 2 veces), sin buscar.
  const frequent = useMemo(() => {
    const v = getVisits();
    return allTiles
      .filter((t) => (v[t.to] ?? 0) >= 2 && (!t.feature || on(t.feature)))
      .sort((a, b) => (v[b.to] ?? 0) - (v[a.to] ?? 0))
      .slice(0, 6);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const settingsHits = nq
    ? SETTINGS_SHORTCUTS.filter((x) => normalizeText(`${x.label} ${x.keywords}`).includes(nq))
    : [];
  const lessonHits = nq
    ? LESSONS.filter((l) => normalizeText(l.title).includes(nq)).slice(0, 4)
    : [];
  const tileHits = nq
    ? allTiles.filter((t) => normalizeText(`${t.label} ${t.keywords ?? ''}`).includes(nq))
    : [];
  const nothing = nq && !tileHits.length && !settingsHits.length && !lessonHits.length;

  return (
    <div className="space-y-5">
      <PageHeader title="Más" />
      <Card className="flex items-center gap-3">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-accent-100 text-xl font-bold text-accent-700 dark:bg-accent-900 dark:text-accent-100">
          {user?.photoURL ? (
            <img src={user.photoURL} alt="" className="h-12 w-12 rounded-full" />
          ) : (
            <LevelIcon className="h-6 w-6" strokeWidth={1.75} />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-ink">
            {mode === 'local' ? 'Modo sin cuenta' : user?.email}
          </p>
          <p className="text-sm text-muted">
            Nivel {LEVEL_INFO[level].label} · {Math.round(progress * 100)} % de misiones
          </p>
        </div>
        <LinkButton to="/ajustes" size="sm">
          Ajustes
        </LinkButton>
      </Card>
      <CloudSignInCard where="more" />
      <Link
        to={next ? `/aprende/${next.id}` : '/aprende'}
        className="flex items-center gap-3 rounded-2xl border border-accent-200 bg-accent-50/70 p-3 transition hover:border-accent-400 dark:border-accent-900 dark:bg-accent-950/40"
      >
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-accent-600 text-white">
          <GraduationCap className="h-6 w-6" strokeWidth={1.75} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold text-ink">Aprende a usar Fina</span>
          <span className="block truncate text-sm text-muted">
            {next ? `Sigue: ${next.title}` : '¡Terminaste tu ruta! Mira más lecciones'} · {pathDone}
            /{path.lessons.length}
          </span>
        </span>
      </Link>
      <label className="flex items-center gap-2 rounded-2xl border border-line bg-surface px-3">
        <Search className="h-5 w-5 text-muted" aria-hidden />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Buscar: viajes, tarjetas, gasolina…"
          aria-label="Buscar en Más"
          className="min-w-0 flex-1 bg-transparent py-3 text-ink outline-none placeholder:text-muted/70"
        />
      </label>
      {!nq && frequent.length >= 2 && (
        <section>
          <h2 className="mb-2 px-1 text-sm font-semibold tracking-wide text-muted uppercase">
            Lo que más usas
          </h2>
          <TileGrid tiles={frequent} />
        </section>
      )}
      {nothing && (
        <p className="px-1 text-center text-muted">
          No encontré “{q.trim()}”. Prueba con otra palabra, como “tarjeta”, “ahorro” o “letra”.
        </p>
      )}
      {settingsHits.length > 0 && (
        <section>
          <h2 className="mb-2 px-1 text-sm font-semibold tracking-wide text-muted uppercase">
            En Ajustes
          </h2>
          <Card className="p-1">
            {settingsHits.map((x) => (
              <Link
                key={x.label}
                to={x.to}
                className="flex items-center gap-3 rounded-xl px-3 py-3 hover:bg-surface-2"
              >
                <Settings className="h-5 w-5 shrink-0 text-muted" aria-hidden />
                <span className="min-w-0 flex-1 font-medium text-ink">{x.label}</span>
                <ArrowRight className="h-4 w-4 text-muted" aria-hidden />
              </Link>
            ))}
          </Card>
        </section>
      )}
      {lessonHits.length > 0 && (
        <section>
          <h2 className="mb-2 px-1 text-sm font-semibold tracking-wide text-muted uppercase">
            En Aprende
          </h2>
          <Card className="p-1">
            {lessonHits.map((l) => (
              <Link
                key={l.id}
                to={`/aprende/${l.id}`}
                className="flex items-center gap-3 rounded-xl px-3 py-3 hover:bg-surface-2"
              >
                <GraduationCap className="h-5 w-5 shrink-0 text-muted" aria-hidden />
                <span className="min-w-0 flex-1 font-medium text-ink">{l.title}</span>
                <ArrowRight className="h-4 w-4 text-muted" aria-hidden />
              </Link>
            ))}
          </Card>
        </section>
      )}
      {SECTIONS.map((sec) => {
        const tiles = sec.tiles.filter(
          (t) =>
            (!t.feature || on(t.feature) || nq) &&
            (!nq || normalizeText(`${t.label} ${t.keywords ?? ''}`).includes(nq)),
        );
        if (!tiles.length) return null;
        return (
          <section key={sec.title}>
            <h2 className="mb-2 px-1 text-sm font-semibold tracking-wide text-muted uppercase">
              {sec.title}
            </h2>
            <TileGrid tiles={tiles} />
          </section>
        );
      })}
      {hidden > 0 && (
        <Card className="border-dashed text-center">
          <p className="font-semibold text-ink">Hay {hidden} funciones apagadas</p>
          <p className="mt-1 text-sm text-muted">
            Presupuestos, metas, deudas, tandas, inversiones… Prende solo las que quieras o cambia
            de nivel. No pierdes nada.
          </p>
          <div className="mt-3 flex flex-wrap justify-center gap-2">
            <LinkButton to="/ajustes#funciones" variant="soft">
              Prender funciones
            </LinkButton>
            <LinkButton to="/niveles" variant="ghost">
              ¿Qué incluye cada nivel?
            </LinkButton>
          </div>
        </Card>
      )}
      <FeedbackCard />
    </div>
  );
}

function TileGrid({ tiles }: { tiles: Tile[] }) {
  return (
    <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
      {tiles.map((t) => (
        <Link
          key={t.to}
          to={t.to}
          className="flex flex-col items-center gap-1.5 rounded-2xl border border-line bg-surface p-3 text-center transition hover:border-accent-300 hover:bg-surface-2"
        >
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent-50 text-accent-700 dark:bg-accent-950/60 dark:text-accent-200">
            <EmojiIcon emoji={t.emoji} className="h-[1.35rem] w-[1.35rem]" />
          </span>
          <span className="text-xs leading-tight font-medium text-ink">{t.label}</span>
        </Link>
      ))}
    </div>
  );
}

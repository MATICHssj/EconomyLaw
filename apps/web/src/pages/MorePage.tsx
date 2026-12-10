import { EmojiIcon, LEVEL_ICONS } from '@/components/icons';
import { FeedbackCard } from '@/components/FeedbackCard';
import { useState } from 'react';
import { Link } from 'react-router';
import { GraduationCap, Search } from 'lucide-react';
import {
  FEATURES,
  LEVEL_INFO,
  normalizeText,
  type FeatureId,
  type Level,
} from '@fina/core';
import { useData } from '@/stores/data';
import { useFeatures } from '@/lib/features';
import { useSession } from '@/stores/session';
import { Card, LinkButton, PageHeader } from '@/components/ui';
import { useMissions } from '@/features/academy/missions';
import { LESSONS, completedLessons } from '@/features/academy/lessons';
import { PATHS, savedPath } from '@/features/academy/guides';

interface Tile {
  to: string;
  emoji: string;
  label: string;
  feature?: FeatureId;
  /** Otras palabras con las que se puede buscar. */
  keywords?: string;
}

const SECTIONS: Array<{ title: string; tiles: Tile[] }> = [
  {
    title: 'Tu dinero',
    tiles: [
      { to: '/pagos', emoji: 'i:calendarClock', label: 'Pagos pendientes', feature: 'payments' },
      { to: '/ingresos', emoji: 'i:salary', label: 'Tus ingresos', feature: 'income' },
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
      { to: '/tarjetas', emoji: '💳', label: 'Tus tarjetas y MSI', feature: 'creditCards' },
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
        keywords: 'quincena nómina 15 días',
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
      { to: '/hogar', emoji: '💑', label: 'Pareja / familia', feature: 'household' },
      { to: '/importar', emoji: '📥', label: 'Importar estado de cuenta', feature: 'import' },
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

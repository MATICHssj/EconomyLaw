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
import { DESTINATIONS, SECTIONS, useLabels, type Tile } from '@/lib/destinations';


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
  const allTiles = DESTINATIONS;
  const named = useLabels();
  const matches = (t: Tile) =>
    normalizeText(`${named(t.to, '')} ${t.label} ${t.keywords ?? ''}`).includes(nq);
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
    ? allTiles.filter(matches)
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
      {!nq && (
        <Link
          to="/a-tu-modo"
          className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-3 transition hover:border-accent-300"
        >
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-accent-50 text-accent-700 dark:bg-accent-950/60 dark:text-accent-200">
            <EmojiIcon emoji="i:sliders" className="h-[1.35rem] w-[1.35rem]" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-semibold text-ink">Fina a tu modo</span>
            <span className="block truncate text-sm text-muted">
              Estilo, barra, nombres, colores y tus números
            </span>
          </span>
          <ArrowRight className="h-4 w-4 text-muted" aria-hidden />
        </Link>
      )}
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
            (!nq || matches(t)),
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
  const named = useLabels();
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
          <span className="text-xs leading-tight font-medium text-ink">{named(t.to, t.label)}</span>
        </Link>
      ))}
    </div>
  );
}

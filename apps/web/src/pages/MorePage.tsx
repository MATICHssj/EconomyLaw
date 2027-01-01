import { levelInfo, useLevelChoice } from '@/features/levels/useLevelChoice';
import { EmojiIcon, LEVEL_ICONS } from '@/components/icons';
import { FeedbackCard } from '@/components/FeedbackCard';
import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { ArrowRight, ChevronDown, GraduationCap, Search, Settings } from 'lucide-react';
import { FEATURES, normalizeText, type FeatureId, type Level } from '@fina/core';
import { useData } from '@/stores/data';
import { useFeatures } from '@/lib/features';
import { useWide } from '@/lib/useWide';
import { useSession } from '@/stores/session';
import { Card, LinkButton, PageHeader, cx } from '@/components/ui';
import { CloudSignInCard } from '@/components/CloudSignIn';
import { useMissions } from '@/features/academy/missions';
import { LESSONS, completedLessons } from '@/features/academy/lessons';
import { PATHS, savedPath } from '@/features/academy/guides';
import { SETTINGS_SHORTCUTS } from '@/lib/settingsShortcuts';
import { getVisits } from '@/lib/navigation';
import { DESTINATIONS, SECTIONS, useLabels, type Tile } from '@/lib/destinations';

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
  const levelChoice = useLevelChoice();
  const done = completedLessons();
  const path = PATHS[savedPath(level)];
  const pathDone = path.lessons.filter((id) => done.has(id)).length;
  const next = LESSONS.find((l) => l.id === path.lessons.find((id) => !done.has(id)));
  const allTiles = DESTINATIONS;
  const named = useLabels();
  const wide = useWide(1024);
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
  const tileHits = nq ? allTiles.filter(matches) : [];
  const nothing = nq && !tileHits.length && !settingsHits.length && !lessonHits.length;

  return (
    <div className="space-y-3">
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
            Nivel {levelInfo(levelChoice).label} · {Math.round(progress * 100)} % de misiones
          </p>
        </div>
        <LinkButton to="/ajustes" size="sm">
          Ajustes
        </LinkButton>
      </Card>
      <CloudSignInCard where="more" />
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
          (t) => (!t.feature || on(t.feature) || nq) && (!nq || matches(t)),
        );
        if (!tiles.length) return null;
        return (
          <Group
            key={sec.title}
            title={sec.title}
            emoji={sec.emoji}
            tiles={tiles}
            fixed={!!nq || wide}
          />
        );
      })}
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

/** Grupos abiertos mientras usas la app: al regresar los encuentras igual. */
const opened = new Set<string>();

/** Un grupo que se abre con un toque; cerrado dice qué trae. */
function Group({
  title,
  emoji,
  tiles,
  fixed,
}: {
  title: string;
  emoji: string;
  tiles: Tile[];
  fixed: boolean;
}) {
  const named = useLabels();
  const [open, setOpen] = useState(opened.has(title));
  if (fixed)
    return (
      <section>
        <h2 className="mb-2 px-1 text-sm font-semibold tracking-wide text-muted uppercase">
          {title}
        </h2>
        <TileGrid tiles={tiles} />
      </section>
    );
  return (
    <section>
      <h2>
        <button
          type="button"
          aria-expanded={open}
          onClick={() => {
            if (open) opened.delete(title);
            else opened.add(title);
            setOpen(!open);
          }}
          className="flex w-full items-center gap-3 rounded-2xl border border-line bg-surface p-3 text-left transition hover:border-accent-300"
        >
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-accent-50 text-accent-700 dark:bg-accent-950/60 dark:text-accent-200">
            <EmojiIcon emoji={emoji} className="h-[1.35rem] w-[1.35rem]" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-semibold text-ink">{title}</span>
            {!open && (
              <span className="block truncate text-sm font-normal text-muted">
                {tiles.map((t) => named(t.to, t.label)).join(', ')}
              </span>
            )}
          </span>
          <ChevronDown
            className={cx('h-5 w-5 shrink-0 text-muted transition', open && 'rotate-180')}
            aria-hidden
          />
        </button>
      </h2>
      {open && (
        <div className="mt-2">
          <TileGrid tiles={tiles} />
        </div>
      )}
    </section>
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

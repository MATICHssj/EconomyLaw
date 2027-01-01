import {
  LEVEL_CHOICES,
  chooseLevel,
  levelInfo,
  useLevelChoice,
} from '@/features/levels/useLevelChoice';
import { useState } from 'react';
import { Link } from 'react-router';
import {
  Bell,
  Download,
  Eraser,
  FileSpreadsheet,
  FlaskConical,
  LogOut,
  RefreshCw,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import {
  ACCENT_PALETTES,
  BALANCE_CHECK_LABELS,
  BUDGET_METHOD_INFO,
  overrideSummary,
  splitTitle,
  BALANCE_CHECK_OPTIONS,
  PERSONAS,
  PERSONA_INFO,
  profilePersonas,
  formatLongDate,
  type AccentName,
  type BalanceCheckEvery,
  type Level,
} from '@fina/core';
import { config, hasCloud } from '@/config';
import {
  clearDemoData,
  hasDemoData,
  loadDemoData,
  setPersonas,
  uploadLocalData,
} from '@/lib/actions';
import { exportAllJson } from '@/lib/exporter';
import { enablePush, pushStatus } from '@/lib/notifications';
import { isCapacitor } from '@/lib/pwa';
import { checkForUpdate, startUpdate } from '@/lib/updates';
import {
  biometricAvailable,
  clearPin,
  enrollBiometric,
  formatWait,
  hasBiometric,
  hasPin,
  setPin,
  verifyPin,
} from '@/lib/security';
import { useData } from '@/stores/data';
import { useSession } from '@/stores/session';
import { setMigration, wantsMigration } from '@/lib/cloud';
import { CloudSignInButtons } from '@/components/CloudSignIn';
import { toast, useUI } from '@/stores/ui';
import {
  Button,
  Card,
  CardTitle,
  Chip,
  Input,
  LinkButton,
  PageHeader,
  Segmented,
  Select,
  Sheet,
  Toggle,
  cx,
} from '@/components/ui';
import { BankNotificationsCard } from './BankNotificationsCard';
import { RestoreBackup } from './RestoreBackup';
import { DiagnosticsRow } from './DiagnosticsRow';
import { AccountSecurity, RescueButton } from './AccountSecurity';
import { DangerSheet, type DangerMode } from './DangerSheet';
import { FeatureToggles } from '@/features/levels/FeatureToggles';
import { useScrollToHash } from '@/features/levels/useBudgetMethod';

/** Ajustes es larga: con esto llegas directo a cada parte. */
const JUMPS = [
  ['cuenta', 'Cuenta'],
  ['perfil', 'Perfil'],
  ['nivel', 'Nivel'],
  ['apariencia', 'Letra y colores'],
  ['notificaciones', 'Avisos'],
  ['seguridad', 'PIN y privacidad'],
  ['datos', 'Respaldo'],
] as const;

export default function SettingsPage() {
  const levelChoice = useLevelChoice();
  const profile = useData((s) => s.profile);
  const settings = useData((s) => s.settings);
  const updateProfile = useData((s) => s.updateProfile);
  const updateSettings = useData((s) => s.updateSettings);
  const setBalanceCheck = useUI((s) => s.setBalanceCheck);
  const session = useSession();
  const [pinOpen, setPinOpen] = useState(false);
  const [pin, setPinValue] = useState('');
  const [pinOffOpen, setPinOffOpen] = useState(false);
  const [pinOffValue, setPinOffValue] = useState('');
  const [pinOffError, setPinOffError] = useState<string | null>(null);
  const [push, setPush] = useState(pushStatus());
  const level: Level = profile?.level ?? 'basic';
  const changes = overrideSummary(level, settings.featureOverrides);
  const [featuresOpen, setFeaturesOpen] = useState(false);
  useScrollToHash();
  // Dirección única: u + uid en hexadecimal (el Worker la decodifica).
  const emailAddress =
    config.emailDomain && session.user && session.mode === 'firebase'
      ? `u${Array.from(new TextEncoder().encode(session.user.uid), (b) => b.toString(16).padStart(2, '0')).join('')}@${config.emailDomain}`
      : null;

  const [danger, setDanger] = useState<DangerMode | null>(null);

  return (
    <div className="space-y-4">
      <PageHeader title="Ajustes" back />
      <nav aria-label="Ir a" className="flex flex-wrap gap-2">
        {JUMPS.map(([id, label]) => (
          <Chip
            key={id}
            onClick={() => document.getElementById(id)?.scrollIntoView({ block: 'start' })}
          >
            {label}
          </Chip>
        ))}
      </nav>

      <Card id="cuenta" className="scroll-mt-4 space-y-3">
        <CardTitle>Cuenta</CardTitle>
        {session.mode === 'local' ? (
          <>
            <p className="text-sm text-muted">
              Estás usando la app <b>sin cuenta</b>: tus datos viven solo en este dispositivo.
              {hasCloud() &&
                ' Inicia sesión y todo se sube a tu cuenta: lo ves en cualquier dispositivo y sigue funcionando sin internet.'}
            </p>
            {hasCloud() && <CloudSignInButtons />}
          </>
        ) : (
          <>
            <p className="text-sm text-ink">{session.user?.email}</p>
            <AccountSecurity />
            <p className="text-xs text-muted">
              Tus datos se guardan en la nube y también en este dispositivo: puedes anotar sin
              internet y se sincronizan solos al reconectar.
            </p>
            {wantsMigration() && (
              <Button
                variant="soft"
                onClick={async () => {
                  const n = await uploadLocalData({ withMeta: false });
                  setMigration(false);
                  toast(`${n} registros subidos a tu cuenta`, 'success');
                }}
              >
                Subir los datos de este dispositivo a mi cuenta
              </Button>
            )}
          </>
        )}
        <Button variant="secondary" onClick={() => void session.signOut()}>
          <LogOut className="h-4 w-4" />{' '}
          {session.mode === 'local' ? 'Salir del modo sin cuenta' : 'Cerrar sesión'}
        </Button>
      </Card>

      <Card id="perfil" className="scroll-mt-4 space-y-3">
        <CardTitle>Perfil</CardTitle>
        <Input
          label="Nombre"
          value={profile?.name ?? ''}
          onChange={(e) => void updateProfile({ name: e.target.value })}
        />
        <div>
          <p className="mb-1.5 text-sm font-medium text-ink">
            ¿Qué te describe? <span className="font-normal text-muted">(puedes elegir varios)</span>
          </p>
          <div className="flex flex-wrap gap-2">
            {PERSONAS.map((p) => {
              const mine = profilePersonas(profile);
              const on = mine.includes(p);
              return (
                <Chip
                  key={p}
                  active={on}
                  onClick={() =>
                    void setPersonas(on ? mine.filter((x) => x !== p) : [...mine, p]).then(() =>
                      toast('Listo, ajusté ejemplos, categorías y lecciones.'),
                    )
                  }
                >
                  {PERSONA_INFO[p].label}
                </Chip>
              );
            })}
          </div>
        </div>
        <Link
          to="/ingresos"
          className="flex items-center justify-between gap-3 rounded-2xl border border-line p-3 hover:border-accent-300"
        >
          <span>
            <span className="block text-sm font-medium text-ink">Tus ingresos</span>
            <span className="block text-xs text-muted">
              {profile?.incomeSources?.length
                ? `${profile.incomeSources.length} ${profile.incomeSources.length === 1 ? 'fuente' : 'fuentes'}: ${profile.incomeSources.map((x) => x.name).join(', ')}`
                : 'Sueldos, negocios, comisiones, lo que te dan… y cada cuándo te caen'}
            </span>
          </span>
          <span className="text-sm font-semibold text-accent-700">Editar</span>
        </Link>
      </Card>

      <Card id="nivel" className="scroll-mt-4 space-y-3">
        <CardTitle
          action={
            <Link to="/niveles" className="text-sm font-semibold text-accent-700">
              ¿Qué incluye cada uno?
            </Link>
          }
        >
          Nivel
        </CardTitle>
        <p className="text-sm text-muted">
          Es tu punto de partida: solo muestra u oculta funciones. Tus datos no cambian.
        </p>
        {LEVEL_CHOICES.map((l) => (
          <button
            key={l}
            type="button"
            onClick={() => void chooseLevel(l)}
            aria-pressed={levelChoice === l}
            className={cx(
              'w-full rounded-2xl border-2 p-3 text-left transition',
              levelChoice === l
                ? 'border-accent-500 bg-accent-50 dark:bg-accent-950/40'
                : 'border-line hover:border-accent-300',
            )}
          >
            <p className="font-semibold text-ink">
              {levelInfo(l).label}{' '}
              <span className="font-normal text-muted">· “{levelInfo(l).tagline}”</span>
            </p>
            <p className="text-sm text-muted">{levelInfo(l).description}</p>
          </button>
        ))}
        <div
          id="funciones"
          className="flex scroll-mt-4 items-center justify-between gap-3 rounded-2xl border border-line p-3"
        >
          <span className="min-w-0">
            <span className="block text-sm font-medium text-ink">Funciones a tu gusto</span>
            <span className="block text-xs text-muted">
              {changes.added.length || changes.removed.length
                ? `Prendiste ${changes.added.length} y apagaste ${changes.removed.length} aparte de tu nivel`
                : 'Prende o apaga cualquier función aunque no sea de tu nivel'}
            </span>
          </span>
          <Button size="sm" variant="soft" onClick={() => setFeaturesOpen(true)}>
            Elegir
          </Button>
        </div>
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-line p-3">
          <span className="min-w-0">
            <span className="block text-sm font-medium text-ink">Forma de repartir tu dinero</span>
            <span className="block text-xs text-muted">
              {settings.budgetMethod === 'split'
                ? splitTitle(settings.budgetSplit)
                : BUDGET_METHOD_INFO[settings.budgetMethod].label}
              {' · no todos usan 50/30/20'}
            </span>
          </span>
          <LinkButton to="/niveles#repartir" size="sm" variant="soft">
            Cambiar
          </LinkButton>
        </div>
      </Card>
      <Sheet
        open={featuresOpen}
        onClose={() => setFeaturesOpen(false)}
        title="Funciones a tu gusto"
        focusFirstField={false}
      >
        <FeatureToggles />
      </Sheet>

      <Card id="apariencia" className="scroll-mt-4 space-y-4">
        <CardTitle>Apariencia</CardTitle>
        <Toggle
          label="Modo sencillo"
          description="Letras grandes y en Inicio solo lo esencial: cuánto tienes disponible y 4 botones."
          checked={settings.simpleMode}
          onChange={(v) => void updateSettings({ simpleMode: v })}
        />
        <div className="flex flex-wrap gap-2">
          <LinkButton to="/a-tu-modo" variant="soft" size="sm">
            Fina a tu modo
          </LinkButton>
          <LinkButton to="/inicio-a-tu-gusto" variant="soft" size="sm">
            Acomodar Inicio
          </LinkButton>
        </div>
        <Segmented
          value={settings.theme}
          onChange={(v) => void updateSettings({ theme: v })}
          options={[
            { value: 'system', label: 'Automático' },
            { value: 'light', label: 'Claro' },
            { value: 'dark', label: 'Oscuro' },
          ]}
        />
        <div>
          <p className="mb-2 text-sm font-medium text-ink">Color</p>
          <div className="grid grid-cols-4 gap-3">
            {(Object.keys(ACCENT_PALETTES) as AccentName[]).map((a) => (
              <button
                key={a}
                type="button"
                onClick={() => void updateSettings({ accent: a })}
                aria-label={ACCENT_PALETTES[a].label}
                aria-pressed={settings.accent === a}
                className="flex flex-col items-center gap-1 text-xs text-muted"
              >
                <span
                  className={cx(
                    'h-10 w-10 rounded-full ring-offset-2 ring-offset-surface',
                    settings.accent === a && 'ring-2 ring-ink',
                  )}
                  style={{ background: ACCENT_PALETTES[a].shades['600'] }}
                />
                {ACCENT_PALETTES[a].label}
              </button>
            ))}
          </div>
        </div>
        <div>
          <p className="mb-2 text-sm font-medium text-ink">Íconos</p>
          <Segmented
            value={settings.iconStyle}
            onChange={(v) => void updateSettings({ iconStyle: v })}
            options={[
              { value: 'simple', label: 'Sencillos' },
              { value: 'emoji', label: 'Emojis' },
            ]}
          />
        </div>
        <div>
          <p className="mb-2 text-sm font-medium text-ink">Tamaño de letra</p>
          <Segmented
            value={settings.fontScale}
            onChange={(v) => void updateSettings({ fontScale: v })}
            options={[
              { value: 'sm', label: 'A' },
              { value: 'md', label: 'A+' },
              { value: 'lg', label: 'A++' },
              { value: 'xl', label: 'A+++' },
            ]}
          />
        </div>
      </Card>

      <Card id="saldos" className="scroll-mt-4 space-y-3">
        <CardTitle>Ponte al corriente</CardTitle>
        <p className="text-sm text-muted">
          Al abrir la app te pregunto cuánto tienes hoy en tus cuentas, para que lo que ves siempre
          cuadre con la realidad.
          {settings.balanceCheckedAt && (
            <> Última revisión: {formatLongDate(settings.balanceCheckedAt)}.</>
          )}
        </p>
        <Select
          label="¿Cada cuánto?"
          value={settings.balanceCheckEvery}
          onChange={(e) =>
            void updateSettings({ balanceCheckEvery: e.target.value as BalanceCheckEvery })
          }
          options={BALANCE_CHECK_OPTIONS.map((v) => ({ value: v, label: BALANCE_CHECK_LABELS[v] }))}
        />
        <Button variant="soft" onClick={() => setBalanceCheck(true)}>
          <RefreshCw className="h-4 w-4" /> Ponerme al corriente ahora
        </Button>
      </Card>

      <Card id="notificaciones" className="scroll-mt-4 space-y-2">
        <CardTitle>Notificaciones</CardTitle>
        {push !== 'granted' ? (
          <Button
            variant="soft"
            onClick={async () => {
              const r = await enablePush();
              setPush(pushStatus());
              toast(
                {
                  granted: 'Notificaciones activadas',
                  denied: 'Las bloqueaste. Actívalas en los ajustes del navegador.',
                  unsupported:
                    'Este navegador no soporta notificaciones. En iPhone, primero instala la app.',
                  'needs-setup':
                    'Permiso dado. Los avisos con la app cerrada se activan cuando el servidor esté configurado.',
                  error: 'No se pudo activar.',
                }[r],
              );
            }}
          >
            <Bell className="h-4 w-4" /> Activar notificaciones
          </Button>
        ) : (
          <p className="text-sm text-income">Notificaciones activadas en este dispositivo.</p>
        )}
        <Toggle
          label="Recordatorios automáticos"
          description="Si algo se repite (Netflix, el gimnasio, el internet…), creo el recordatorio solo y te aviso 2 días antes."
          checked={settings.autoReminders}
          onChange={(v) => void updateSettings({ autoReminders: v })}
        />
        <Toggle
          label="Pagos de tarjeta"
          description={`Aviso ${settings.notifications.cardDueDaysBefore} días antes de la fecha límite`}
          checked={settings.notifications.cardDue}
          onChange={(v) =>
            void updateSettings({ notifications: { ...settings.notifications, cardDue: v } })
          }
        />
        <Toggle
          label="Recurrentes"
          description="Renta, servicios y suscripciones"
          checked={settings.notifications.recurring}
          onChange={(v) =>
            void updateSettings({ notifications: { ...settings.notifications, recurring: v } })
          }
        />
        <Toggle
          label="Presupuesto"
          description="Al llegar al 80 % y al 100 %"
          checked={settings.notifications.budgetAlerts}
          onChange={(v) =>
            void updateSettings({ notifications: { ...settings.notifications, budgetAlerts: v } })
          }
        />
        <Toggle
          label="Resumen semanal"
          description="Domingo en la tarde"
          checked={settings.notifications.weeklySummary}
          onChange={(v) =>
            void updateSettings({ notifications: { ...settings.notifications, weeklySummary: v } })
          }
        />
        <div className="grid grid-cols-2 gap-3 pt-1">
          <Input
            label="Silencio desde"
            type="time"
            value={settings.quietHours.from}
            onChange={(e) =>
              void updateSettings({ quietHours: { ...settings.quietHours, from: e.target.value } })
            }
          />
          <Input
            label="hasta"
            type="time"
            value={settings.quietHours.to}
            onChange={(e) =>
              void updateSettings({ quietHours: { ...settings.quietHours, to: e.target.value } })
            }
          />
        </div>
      </Card>

      <BankNotificationsCard />

      <Card id="seguridad" className="scroll-mt-4 space-y-2">
        <CardTitle>Seguridad y privacidad</CardTitle>
        <Toggle
          label="Modo discreto"
          description="Oculta los montos (útil en público). También con el ojito de Inicio."
          checked={settings.privacyMode}
          onChange={(v) => void updateSettings({ privacyMode: v })}
        />
        <Toggle
          label="Bloqueo con PIN"
          description={
            isCapacitor()
              ? 'Pide un PIN al abrir la app. Además, Fina se oculta en apps recientes y no deja tomar capturas.'
              : 'Pide un PIN al abrir la app.'
          }
          checked={settings.pinEnabled}
          onChange={(v) => {
            if (v) setPinOpen(true);
            else if (hasPin()) {
              // Para quitarlo hay que saberlo: así nadie lo quita si dejas el teléfono abierto.
              setPinOffValue('');
              setPinOffError(null);
              setPinOffOpen(true);
            } else {
              clearPin();
              void updateSettings({ pinEnabled: false });
            }
          }}
        />
        {settings.pinEnabled && biometricAvailable() && !hasBiometric() && (
          <Button
            variant="soft"
            size="sm"
            onClick={() =>
              void enrollBiometric().then((ok) =>
                toast(ok ? 'Huella / Face ID activado' : 'No se pudo activar'),
              )
            }
          >
            Usar huella o Face ID
          </Button>
        )}
        <p className="pt-1 text-xs text-muted">
          Nunca pedimos ni guardamos contraseñas de tu banco.
        </p>
      </Card>

      {emailAddress && (
        <Card className="space-y-2">
          <CardTitle>Correos del banco (registro automático)</CardTitle>
          <p className="text-sm text-muted">
            Reenvía a esta dirección los correos de “compra aprobada” de tu banco y se registran
            solos:
          </p>
          <button
            type="button"
            className="w-full rounded-xl bg-surface-2 p-3 font-mono text-sm text-ink"
            onClick={() =>
              void navigator.clipboard
                .writeText(emailAddress)
                .then(() => toast('Dirección copiada'))
            }
          >
            {emailAddress}
          </button>
          <ol className="list-decimal space-y-1 pl-5 text-sm text-muted">
            <li>
              En Gmail (computadora) → Configuración → Ver toda la configuración → Reenvío →
              “Agregar una dirección” y pega la de arriba.
            </li>
            <li>
              Busca un correo de tu banco → ⋮ → “Filtrar mensajes similares” → Crear filtro →
              “Reenviar a” esa dirección.
            </li>
            <li>Listo: cada compra te llegará como notificación para confirmar la categoría.</li>
          </ol>
        </Card>
      )}

      <Card id="datos" className="scroll-mt-4 space-y-2">
        <CardTitle>Tus datos</CardTitle>
        <Link
          to="/resumen"
          className="flex items-center gap-3 rounded-2xl border border-accent-200 bg-accent-50/60 p-3 hover:border-accent-400 dark:border-accent-900 dark:bg-accent-950/30"
        >
          <FileSpreadsheet
            className="h-6 w-6 shrink-0 text-accent-700 dark:text-accent-300"
            aria-hidden
          />
          <span className="min-w-0 flex-1">
            <span className="block font-semibold text-ink">Resumen de tus finanzas</span>
            <span className="block text-xs text-muted">
              Todo junto y fácil de leer. Eliges el periodo y si quieres lo que utilizaste, lo que
              recibiste o todo, y lo bajas en Excel.
            </span>
          </span>
        </Link>
        <Button variant="secondary" size="sm" onClick={() => void exportAllJson()}>
          <Download className="h-4 w-4" /> Respaldo completo (para restaurar en Fina)
        </Button>
        <RestoreBackup />
        {hasDemoData() ? (
          <Button variant="secondary" onClick={() => void clearDemoData()}>
            <Eraser className="h-4 w-4" /> Borrar datos de ejemplo
          </Button>
        ) : (
          <Button variant="secondary" onClick={() => void loadDemoData()}>
            <FlaskConical className="h-4 w-4" /> Cargar datos de ejemplo (3 meses)
          </Button>
        )}
        <Link
          to="/categorias"
          className="block rounded-xl px-1 py-2 text-sm font-medium text-accent-600"
        >
          Editar categorías →
        </Link>
        <RescueButton />
        <div id="reiniciar" className="scroll-mt-4 space-y-2 border-t border-line pt-3">
          <p className="text-sm font-medium text-ink">Empezar de nuevo</p>
          <Button
            variant="secondary"
            block
            className="text-rose-600"
            onClick={() => setDanger('reset')}
          >
            <RotateCcw className="h-4 w-4" /> Reiniciar desde cero
          </Button>
          <Button
            variant="ghost"
            block
            className="text-rose-600"
            onClick={() => setDanger('delete')}
          >
            <Trash2 className="h-4 w-4" />{' '}
            {session.mode === 'firebase'
              ? 'Borrar mi cuenta y todos mis datos'
              : 'Borrar todos mis datos'}
          </Button>
        </div>
        <DangerSheet
          mode={danger ?? 'reset'}
          open={danger !== null}
          onClose={() => setDanger(null)}
        />
      </Card>

      <Card className="space-y-1 text-sm text-muted">
        <p>
          Fina v{config.version} · {config.buildDate}
        </p>
        <DiagnosticsRow />
        {isCapacitor() && config.build && (
          <button
            type="button"
            className="font-medium text-accent-600"
            onClick={async () => {
              const u = await checkForUpdate(true).catch(() => null);
              if (u?.available) void startUpdate(u);
              else
                toast(
                  u ? 'Ya tienes la versión más reciente.' : 'No pude revisar. ¿Tienes internet?',
                  u ? 'success' : 'error',
                );
            }}
          >
            Buscar actualización
          </button>
        )}
        <p>
          <Link className="underline" to="/privacidad">
            Aviso de privacidad
          </Link>{' '}
          ·{' '}
          <Link className="underline" to="/terminos">
            Términos
          </Link>{' '}
          ·{' '}
          <Link className="underline" to="/instalar">
            Instalar la app
          </Link>
        </p>
      </Card>

      <Sheet
        open={pinOpen}
        onClose={() => setPinOpen(false)}
        title="Crea tu PIN"
        footer={
          <Button
            block
            disabled={!/^\d{4,6}$/.test(pin)}
            onClick={async () => {
              await setPin(pin);
              await updateSettings({ pinEnabled: true });
              setPinValue('');
              setPinOpen(false);
              toast('PIN activado');
            }}
          >
            Guardar PIN
          </Button>
        }
      >
        <Input
          label="PIN de 4 a 6 dígitos"
          type="password"
          inputMode="numeric"
          autoComplete="new-password"
          maxLength={6}
          value={pin}
          onChange={(e) => setPinValue(e.target.value.replace(/\D/g, ''))}
          hint="Se guarda cifrado solo en este dispositivo."
        />
      </Sheet>
      <Sheet
        open={pinOffOpen}
        onClose={() => setPinOffOpen(false)}
        title="Quitar el PIN"
        footer={
          <Button
            block
            variant="danger"
            disabled={!/^\d{4,6}$/.test(pinOffValue)}
            onClick={async () => {
              const r = await verifyPin(pinOffValue);
              if (!r.ok) {
                setPinOffValue('');
                setPinOffError(
                  r.lockedUntil
                    ? `El PIN no es correcto. Espera ${formatWait(r.lockedUntil - Date.now())} para intentar de nuevo.`
                    : 'El PIN no es correcto.',
                );
                return;
              }
              clearPin();
              await updateSettings({ pinEnabled: false });
              setPinOffOpen(false);
              toast('PIN quitado');
            }}
          >
            Quitar PIN
          </Button>
        }
      >
        <Input
          label="Escribe tu PIN actual"
          type="password"
          inputMode="numeric"
          autoComplete="current-password"
          maxLength={6}
          value={pinOffValue}
          onChange={(e) => {
            setPinOffError(null);
            setPinOffValue(e.target.value.replace(/\D/g, ''));
          }}
          hint={
            pinOffError ? (
              <span className="text-rose-600 dark:text-rose-400" role="alert">
                {pinOffError}
              </span>
            ) : undefined
          }
        />
      </Sheet>
    </div>
  );
}

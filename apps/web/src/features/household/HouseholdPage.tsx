import { useMemo, useState } from 'react';
import { Copy, Share2, Users } from 'lucide-react';
import {
  householdMonth,
  formatMonthKey,
  monthEnd,
  monthKey,
  monthStart,
  todayISO,
  whoseForDate,
  type DayWhose,
  type Household,
} from '@fina/core';
import { hasCloud } from '@/config';
import { HouseholdSummary, MoneyArrangement } from './MoneyArrangement';
import {
  createHousehold,
  createInvite,
  createLocalHousehold,
  joinHousehold,
  leaveHousehold,
  setDayWhose,
  updateHousehold,
} from '@/lib/household';
import { useToday } from '@/lib/finance';
import { useData } from '@/stores/data';
import { useSession } from '@/stores/session';
import { usePartner } from './usePartner';
import { toast } from '@/stores/ui';
import {
  Button,
  Card,
  CardTitle,
  Input,
  MoneyInput,
  LinkButton,
  PageHeader,
  Segmented,
  Tip,
  confirmDialog,
} from '@/components/ui';

export default function HouseholdPage() {
  const household = useData((s) => s.household);
  const mode = useSession((s) => s.mode);
  const backendKind = useData((s) => s.backend?.kind);
  if (household) return <HouseholdView household={household} />;
  if (hasCloud() && mode === 'firebase') return <Setup />;
  if (backendKind === 'local') return <LocalSetup />;
  return <NeedsAccount />;
}

/** Sin cuenta: la pareja usa este mismo teléfono (los dos anotan aquí). */
function LocalSetup() {
  const profileName = useData((s) => s.profile?.name ?? '');
  const [myName, setMyName] = useState(profileName);
  const [partnerName, setPartnerName] = useState('');
  const [usual, setUsual] = useState<DayWhose>('mine');
  const [phones, setPhones] = useState<'each' | 'one'>('each');
  const [busy, setBusy] = useState(false);
  async function start() {
    setBusy(true);
    try {
      await createLocalHousehold({
        myName,
        partnerName,
        splitMode: 'equal',
        usualWhose: usual,
        perPhone: phones === 'each',
      });
      toast('Listo: ya pueden llevar su dinero en pareja.', 'success');
    } catch (e) {
      toast((e as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="space-y-4">
      <PageHeader title="Pareja / familia" back />
      <Card className="bg-gradient-to-br from-rose-50 to-accent-50 dark:from-rose-950/40 dark:to-accent-950/40">
        <span className="grid size-11 place-items-center rounded-xl bg-white/70 text-accent-600 dark:bg-white/10">
          <Users className="size-5" />
        </span>
        <h2 className="mt-2 text-xl font-bold text-ink">En pareja, a su manera</h2>
        <ul className="mt-2 space-y-1 text-sm text-ink">
          <li>Un día comparten todo y otro cada quien paga lo suyo: tú decides cada día.</li>
          <li>Cada gasto puede ser tuyo, de los dos o de tu pareja.</li>
          <li>“Cuentas claras”: quién ha pagado más y cuánto pasar para quedar a mano.</li>
          <li>Tu reparto de la quincena cuenta solo tu parte de lo de los dos.</li>
        </ul>
      </Card>
      <Card className="space-y-4">
        <Input label="Tu nombre" value={myName} onChange={(e) => setMyName(e.target.value)} />
        <Input
          label="Nombre de tu pareja"
          value={partnerName}
          onChange={(e) => setPartnerName(e.target.value)}
          placeholder="Sam"
        />
        <div>
          <p className="mb-1.5 text-sm font-medium text-ink">¿Dónde anota cada quien?</p>
          <Segmented<'each' | 'one'>
            label="¿Dónde anota cada quien?"
            value={phones}
            onChange={setPhones}
            options={[
              { value: 'each', label: 'Cada quien en su teléfono' },
              { value: 'one', label: 'Los dos en este' },
            ]}
          />
          <p className="mt-1.5 text-xs text-muted">
            {phones === 'each'
              ? 'Aquí llevas lo tuyo y lo que pagues de los dos. Tu pareja hace lo mismo en el suyo.'
              : 'Los dos anotan aquí y marcan de quién es cada cuenta y cada gasto.'}
          </p>
        </div>
        <div>
          <p className="mb-1.5 text-sm font-medium text-ink">En el día a día, normalmente…</p>
          <Segmented<DayWhose>
            label="En el día a día, normalmente"
            value={usual}
            onChange={setUsual}
            options={[
              { value: 'mine', label: 'Cada quien lo suyo' },
              { value: 'both', label: 'Compartimos todo' },
            ]}
          />
          <p className="mt-1.5 text-xs text-muted">
            Es solo lo que viene marcado. Cualquier día lo cambian con un toque en Inicio.
          </p>
        </div>
        <Button block disabled={busy || !partnerName.trim()} onClick={() => void start()}>
          Empezar en pareja
        </Button>
        <p className="text-xs text-muted">
          Se reparte 50 / 50; luego lo pueden cambiar (según ingreso, una persona pone el dinero,
          fondo común…).{' '}
          {phones === 'one'
            ? 'Se guarda solo en este teléfono.'
            : hasCloud()
              ? 'Por ahora se guarda solo en este teléfono. Para juntar lo de los dos, entra con tu cuenta e invita a tu pareja.'
              : 'Por ahora se guarda solo en este teléfono. Juntar los dos teléfonos llegará con las cuentas.'}
        </p>
      </Card>
    </div>
  );
}

/** Lo normal en el día a día y lo de hoy. */
function DayToDay({ household }: { household: Household }) {
  const today = useToday();
  return (
    <Card className="space-y-3">
      <CardTitle>El día a día</CardTitle>
      <div>
        <p className="mb-1.5 text-sm font-medium text-ink">Hoy</p>
        <Segmented<DayWhose>
          label="Hoy"
          value={whoseForDate(household, today)}
          onChange={(w) => void setDayWhose(household, w)}
          options={[
            { value: 'mine', label: 'Cada quien lo suyo' },
            { value: 'both', label: 'Compartimos todo' },
          ]}
        />
      </div>
      <div>
        <p className="mb-1.5 text-sm font-medium text-ink">Lo normal (los demás días)</p>
        <Segmented<DayWhose>
          label="Lo normal"
          value={household.usualWhose ?? 'mine'}
          onChange={(w) => void updateHousehold(household.id, { usualWhose: w })}
          options={[
            { value: 'mine', label: 'Cada quien lo suyo' },
            { value: 'both', label: 'Compartimos todo' },
          ]}
        />
      </div>
      <p className="text-xs text-muted">
        Es lo que viene marcado al anotar. ¿Un día fue distinto? En Movimientos toca el botón de ese
        día y elige “Compartimos todo” o “Cada quien lo suyo”.
      </p>
    </Card>
  );
}

function NeedsAccount() {
  return (
    <div className="space-y-4">
      <PageHeader title="Pareja / familia" back />
      <Card className="text-center">
        <p className="text-5xl"></p>
        <h2 className="mt-2 text-xl font-bold text-ink">Lleven juntos el dinero de la casa</h2>
        <p className="mt-2 text-muted">
          Gastos comunes, presupuesto compartido y “cuentas claras”: quién ha puesto más y cuánto le
          toca a cada quien (50/50 o según lo que gana cada uno). Sus cuentas personales siguen
          siendo privadas.
        </p>
        <p className="mt-4 text-sm text-muted">
          {hasCloud()
            ? 'Para compartir necesitas entrar con tu cuenta (Ajustes → Cuenta).'
            : 'Esta función se activa cuando la app esté conectada a la nube (Firebase).'}
        </p>
      </Card>
    </div>
  );
}

function Setup() {
  const income = useData((s) => s.profile?.monthlyIncomeCents);
  const [tab, setTab] = useState<'create' | 'join'>('create');
  const [name, setName] = useState('Nuestra casa');
  const [splitMode, setSplitMode] = useState<Household['splitMode']>('equal');
  const [code, setCode] = useState('');
  const [myIncome, setMyIncome] = useState(income ?? 0);
  const [busy, setBusy] = useState(false);
  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      toast((e as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="space-y-4">
      <PageHeader title="Pareja / familia" back />
      <Card className="bg-gradient-to-br from-rose-50 to-accent-50 dark:from-rose-950/40 dark:to-accent-950/40">
        <span className="grid size-11 place-items-center rounded-xl bg-white/70 text-accent-600 dark:bg-white/10">
          <Users className="size-5" />
        </span>
        <h2 className="mt-2 text-xl font-bold text-ink">Finanzas en pareja o en familia</h2>
        <ul className="mt-2 space-y-1 text-sm text-ink">
          <li>Un espacio compartido para la renta, el súper y los servicios.</li>
          <li>Tus cuentas personales siguen siendo solo tuyas.</li>
          <li>“Cuentas claras”: quién ha pagado más y cuánto transferir para quedar a mano.</li>
          <li>Metas juntos: viaje, enganche, boda…</li>
        </ul>
      </Card>
      <Segmented
        value={tab}
        onChange={setTab}
        options={[
          { value: 'create', label: 'Crear hogar' },
          { value: 'join', label: 'Tengo un código' },
        ]}
      />
      {tab === 'create' ? (
        <Card className="space-y-4">
          <Input label="Nombre del hogar" value={name} onChange={(e) => setName(e.target.value)} />
          <div>
            <p className="mb-1.5 text-sm font-medium text-ink">
              ¿Cómo se reparten los gastos comunes?
            </p>
            <Segmented
              value={splitMode}
              onChange={setSplitMode}
              options={[
                { value: 'equal', label: '50 / 50' },
                { value: 'income', label: 'Según ingreso' },
              ]}
            />
            <p className="mt-1.5 text-xs text-muted">
              {splitMode === 'equal'
                ? 'Cada quien pone la mitad.'
                : 'Quien gana más pone más (p. ej. 60/40). Es lo más justo cuando los sueldos son distintos.'}
            </p>
          </div>
          {splitMode === 'income' && (
            <MoneyInput
              label="Tu ingreso mensual (solo se usa para el porcentaje)"
              value={myIncome}
              onChange={setMyIncome}
            />
          )}
          <Button
            block
            disabled={busy || !name}
            onClick={() => void run(() => createHousehold(name, splitMode, myIncome || undefined))}
          >
            Crear e invitar a mi pareja
          </Button>
        </Card>
      ) : (
        <Card className="space-y-4">
          <Input
            label="Código de invitación"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="ABC123"
            maxLength={6}
            autoCapitalize="characters"
          />
          <MoneyInput
            label="Tu ingreso mensual (opcional)"
            value={myIncome}
            onChange={setMyIncome}
            hint="Solo si van a repartir según ingreso."
          />
          <Button
            block
            disabled={busy || code.length < 6}
            onClick={() => void run(() => joinHousehold(code, myIncome || undefined))}
          >
            Unirme
          </Button>
        </Card>
      )}
    </div>
  );
}

function HouseholdView({ household }: { household: Household }) {
  const txs = useData((s) => s.data.transactions);
  const uid = usePartner().uid ?? undefined;
  const [code, setCode] = useState<string | null>(null);
  const [month] = useState(monthKey(todayISO()));
  const balance = useMemo(
    () =>
      householdMonth(
        household,
        txs.filter(
          (t) =>
            t.space === 'household' && t.date >= monthStart(month) && t.date <= monthEnd(month),
        ),
      ),
    [household, txs, month],
  );
  const names = (id: string) => (id === uid ? 'Tú' : (household.memberNames[id] ?? 'Integrante'));

  async function invite() {
    try {
      const c = await createInvite(household.id);
      setCode(c);
    } catch (e) {
      toast((e as Error).message, 'error');
    }
  }
  const shareText = code
    ? `Únete a nuestro hogar en Fina para llevar juntos los gastos. Abre la app → Más → Pareja / familia → "Tengo un código" y escribe: ${code}`
    : '';

  return (
    <div className="space-y-4">
      <PageHeader
        title={`${household.name}`}
        subtitle={
          household.perPhone
            ? 'Cada quien en su teléfono'
            : household.local
              ? 'Los dos en este teléfono'
              : `${household.members.length} integrantes`
        }
        back
      />
      <DayToDay household={household} />
      {household.local && (
        <Card className="space-y-2">
          <CardTitle>¿Dónde anota cada quien?</CardTitle>
          <Segmented<'each' | 'one'>
            label="¿Dónde anota cada quien?"
            value={household.perPhone ? 'each' : 'one'}
            onChange={(v) => void updateHousehold(household.id, { perPhone: v === 'each' })}
            options={[
              { value: 'each', label: 'Cada quien en su teléfono' },
              { value: 'one', label: 'Los dos en este' },
            ]}
          />
        </Card>
      )}
      <Card>
        <CardTitle>Cuentas claras · {formatMonthKey(month)}</CardTitle>
        <HouseholdSummary household={household} month={balance} names={names} uid={uid} />
      </Card>
      {household.members.length > 1 && (
        <LinkButton to="/hogar/juntos" variant="soft" className="w-full">
          Ver lo tuyo, lo de tu pareja y lo de los dos
        </LinkButton>
      )}
      {!household.local && (
        <Card className="space-y-3">
          <CardTitle>Invitar</CardTitle>
          {code ? (
            <>
              <p className="text-center text-4xl font-extrabold tracking-[0.3em] text-accent-600">
                {code}
              </p>
              <p className="text-center text-sm text-muted">Válido por 7 días.</p>
              <div className="flex gap-2">
                <Button
                  variant="secondary"
                  block
                  onClick={() =>
                    void navigator.clipboard.writeText(code).then(() => toast('Código copiado'))
                  }
                >
                  <Copy className="h-4 w-4" /> Copiar
                </Button>
                <Button
                  block
                  onClick={() =>
                    navigator.share
                      ? void navigator.share({ text: shareText }).catch(() => {})
                      : window.open(
                          `https://wa.me/?text=${encodeURIComponent(shareText)}`,
                          '_blank',
                        )
                  }
                >
                  <Share2 className="h-4 w-4" /> Compartir
                </Button>
              </div>
            </>
          ) : (
            <Button block variant="soft" onClick={() => void invite()}>
              Generar código de invitación
            </Button>
          )}
        </Card>
      )}
      <MoneyArrangement household={household} names={names} />
      <Tip>
        Al anotar, elige <b>“De los dos”</b> para un gasto compartido, <b>“Solo mío”</b> para algo
        personal o <b>“De tu pareja”</b> si le pagaste algo suyo. También puedes compartir viajes,
        cuentas y metas.
      </Tip>
      <Button
        variant="ghost"
        className="w-full text-rose-600"
        onClick={async () => {
          if (
            await confirmDialog(household.local ? '¿Dejar el modo pareja?' : '¿Salir del hogar?', {
              text: household.local
                ? 'Lo de los dos pasa a ser tuyo en este teléfono. No se borra nada.'
                : 'Dejarás de ver los gastos compartidos. Tus datos personales no se tocan.',
              danger: true,
              ok: household.local ? 'Dejar' : 'Salir',
            })
          )
            await leaveHousehold(household.id);
        }}
      >
        {household.local ? 'Dejar el modo pareja' : 'Salir del hogar'}
      </Button>
    </div>
  );
}

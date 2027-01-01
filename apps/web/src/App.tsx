import { CommandPalette } from '@/components/CommandPalette';
import { lazy, Suspense, useEffect, useLayoutEffect } from 'react';
import { createHashRouter, Navigate, Outlet, RouterProvider, useNavigate } from 'react-router';
import { screenReady } from '@/lib/destinations';
import { useFeatures } from '@/lib/features';
import { ScreenSheet } from '@/features/style/ScreenSheet';
import { useSession } from '@/stores/session';
import { useData } from '@/stores/data';
import { useUI } from '@/stores/ui';
import { useThemeEffect } from '@/lib/theme';
import { processDueRecurring, refreshFxRates } from '@/lib/actions';
import { processDueFinancing } from '@/lib/financing';
import { processAutoReminders } from '@/lib/autoReminders';
import { importPendingBankNotifications, listenBankNotifications } from '@/lib/bankNotifications';
import { isCapacitor } from '@/lib/pwa';
import { Layout } from '@/components/Layout';
import { ConfirmHost, Toasts } from '@/components/ui';
import { Splash } from '@/components/Splash';
import { IosInstallHint } from '@/components/IosInstallHint';
import { UpdateSheet } from '@/components/UpdateSheet';
import { notifyIfUpdate } from '@/lib/updates';
import { CaptureSheet } from '@/features/capture/CaptureSheet';
import { EditTransactionSheet } from '@/features/transactions/EditTransactionSheet';
import { BalanceCheckSheet, useBalanceCheckAutoOpen } from '@/features/home/BalanceCheckSheet';
import { LockScreen, useAutoLock } from '@/features/security/LockScreen';
import { AuthScreen } from '@/features/auth/AuthScreen';
import { VerifyEmailScreen } from '@/features/auth/VerifyEmailScreen';
import { Onboarding } from '@/features/onboarding/Onboarding';
import { useCloudMigration } from '@/features/auth/CloudMigration';
import { HomePage } from '@/features/home/HomePage';
import { useAutoSaveProcessor } from '@/lib/saving';
import { useWidget } from '@/lib/widget';
import { useScreenPrivacy } from '@/lib/screenPrivacy';
import { TransactionsPage } from '@/features/transactions/TransactionsPage';

const BudgetPage = lazy(() => import('@/features/budget/BudgetPage'));
const MorePage = lazy(() => import('@/pages/MorePage'));
const AccountsPage = lazy(() => import('@/features/accounts/AccountsPage'));
const AccountDetailPage = lazy(() => import('@/features/accounts/AccountDetailPage'));
const CardsPage = lazy(() => import('@/features/accounts/CardsPage'));
const CardPotsPage = lazy(() => import('@/features/cardpots/CardPotsPage'));
const CardPotPage = lazy(() => import('@/features/cardpots/CardPotPage'));
const CouplePage = lazy(() => import('@/features/household/CouplePage'));
const RecurringPage = lazy(() => import('@/features/recurring/RecurringPage'));
const GoalsPage = lazy(() => import('@/features/goals/GoalsPage'));
const ReportsPage = lazy(() => import('@/features/reports/ReportsPage'));
const AgendaPage = lazy(() => import('@/features/agenda/AgendaPage'));
const ImportPage = lazy(() => import('@/features/import/ImportPage'));
const CategoriesPage = lazy(() => import('@/features/settings/CategoriesPage'));
const RulesPage = lazy(() => import('@/features/settings/RulesPage'));
const DebtsPage = lazy(() => import('@/features/expert/DebtsPage'));
const PeoplePage = lazy(() => import('@/features/expert/PeoplePage'));
const TandasPage = lazy(() => import('@/features/expert/TandasPage'));
const InvestmentsPage = lazy(() => import('@/features/expert/InvestmentsPage'));
const NetWorthPage = lazy(() => import('@/features/expert/NetWorthPage'));
const ProjectionPage = lazy(() => import('@/features/expert/ProjectionPage'));
const SatPage = lazy(() => import('@/features/expert/SatPage'));
const HouseholdPage = lazy(() => import('@/features/household/HouseholdPage'));
const WhatsAppPage = lazy(() => import('@/features/whatsapp/WhatsAppPage'));
const AssistantPage = lazy(() => import('@/features/assistant/AssistantPage'));
const AcademyPage = lazy(() => import('@/features/academy/AcademyPage'));
const LessonPage = lazy(() => import('@/features/academy/LessonPage'));
const HealthPage = lazy(() => import('@/features/health/HealthPage'));
const TripsPage = lazy(() => import('@/features/trips/TripsPage'));
const TripDetailPage = lazy(() => import('@/features/trips/TripDetailPage'));
const PaymentsPage = lazy(() => import('@/features/payments/PaymentsPage'));
const FinancingPage = lazy(() => import('@/features/financing/FinancingPage'));
const IncomePage = lazy(() => import('@/features/income/IncomePage'));
const SummaryPage = lazy(() => import('@/features/reports/SummaryPage'));
const OwedPage = lazy(() => import('@/features/financing/OwedPage'));
const LevelsPage = lazy(() => import('@/features/levels/LevelsPage'));
const GasPage = lazy(() => import('@/features/tools/GasPage'));
const SplitBillPage = lazy(() => import('@/features/tools/SplitBillPage'));
const AguinaldoPage = lazy(() => import('@/features/tools/AguinaldoPage'));
const MsiPage = lazy(() => import('@/features/tools/MsiPage'));
const AforePage = lazy(() => import('@/features/tools/AforePage'));
const BuyCheckPage = lazy(() => import('@/features/saving/BuyCheckPage'));
const WishlistPage = lazy(() => import('@/features/saving/WishlistPage'));
const AutoSavePage = lazy(() => import('@/features/saving/AutoSavePage'));
const ChargesPage = lazy(() => import('@/features/control/ChargesPage'));
const QuincenasPage = lazy(() => import('@/features/reports/QuincenasPage'));
const WarrantiesPage = lazy(() => import('@/features/control/WarrantiesPage'));
const PayrollPage = lazy(() => import('@/features/payroll/PayrollPage'));
const PaySplitPage = lazy(() => import('@/features/paysplit/PaySplitPage'));
const BanksPage = lazy(() => import('@/features/accounts/BanksPage'));
const TagsPage = lazy(() => import('@/features/control/TagsPage'));
const StylePage = lazy(() => import('@/features/style/StylePage'));
const SheetsPage = lazy(() => import('@/features/sheets/SheetsPage'));
const SheetPage = lazy(() => import('@/features/sheets/SheetPage'));
const FixedTermPage = lazy(() => import('@/features/tools/FixedTermPage'));
const ComparePage = lazy(() => import('@/features/reports/ComparePage'));
const PastePage = lazy(() => import('@/features/capture/PastePage'));
const MonthsPage = lazy(() => import('@/features/reports/MonthsPage'));
const YearPage = lazy(() => import('@/features/reports/YearPage'));
const CompletePage = lazy(() => import('@/features/transactions/CompletePage'));
const GrowthPage = lazy(() => import('@/features/tools/GrowthPage'));
const HomeLayoutPage = lazy(() => import('@/features/home/HomeLayoutPage'));
const SettingsPage = lazy(() => import('@/features/settings/SettingsPage'));
const InstallPage = lazy(() => import('@/pages/InstallPage'));
const LegalPage = lazy(() => import('@/pages/LegalPage'));

let started = false;

/** Al abrir la app (no al navegar) sale la pantalla que cada quien eligió. */
function useStartPage() {
  const startPage = useData((s) => s.settings.startPage);
  const on = useFeatures();
  const nav = useNavigate();
  useLayoutEffect(() => {
    if (started) return;
    started = true;
    // Si vienes de un atajo o un enlace, ese manda.
    if (location.search || !['', '#', '#/'].includes(location.hash)) return;
    if (startPage !== '/' && screenReady(startPage, on)) void nav(startPage, { replace: true });
  }, [startPage, on, nav]);
}

function Shell() {
  useStartPage();
  useBalanceCheckAutoOpen();
  return (
    <Layout>
      <Suspense fallback={<div className="py-20 text-center text-muted">Cargando…</div>}>
        <Outlet />
      </Suspense>
      <CaptureSheet />
      <CommandPalette />
      <ScreenSheet />
      <EditTransactionSheet />
      <BalanceCheckSheet />
    </Layout>
  );
}

const router = createHashRouter([
  {
    element: <Shell />,
    children: [
      { path: '/', element: <HomePage /> },
      { path: '/movimientos', element: <TransactionsPage /> },
      { path: '/presupuesto', element: <BudgetPage /> },
      { path: '/mas', element: <MorePage /> },
      { path: '/cuentas', element: <AccountsPage /> },
      { path: '/cuentas/:id', element: <AccountDetailPage /> },
      { path: '/tarjetas', element: <CardsPage /> },
      { path: '/recurrentes', element: <RecurringPage /> },
      { path: '/metas', element: <GoalsPage /> },
      { path: '/reportes', element: <ReportsPage /> },
      { path: '/calendario', element: <AgendaPage /> },
      { path: '/importar', element: <ImportPage /> },
      { path: '/categorias', element: <CategoriesPage /> },
      { path: '/reglas', element: <RulesPage /> },
      { path: '/deudas', element: <DebtsPage /> },
      { path: '/personas', element: <PeoplePage /> },
      { path: '/tandas', element: <TandasPage /> },
      { path: '/inversiones', element: <InvestmentsPage /> },
      { path: '/patrimonio', element: <NetWorthPage /> },
      { path: '/proyeccion', element: <ProjectionPage /> },
      { path: '/sat', element: <SatPage /> },
      { path: '/hogar', element: <HouseholdPage /> },
      { path: '/whatsapp', element: <WhatsAppPage /> },
      { path: '/asistente', element: <AssistantPage /> },
      { path: '/aprende', element: <AcademyPage /> },
      { path: '/aprende/:id', element: <LessonPage /> },
      { path: '/salud', element: <HealthPage /> },
      { path: '/viajes', element: <TripsPage /> },
      { path: '/viajes/:id', element: <TripDetailPage /> },
      { path: '/pagos', element: <PaymentsPage /> },
      { path: '/plazos', element: <FinancingPage /> },
      { path: '/ingresos', element: <IncomePage /> },
      { path: '/mes-a-mes', element: <MonthsPage /> },
      { path: '/comparar', element: <ComparePage /> },
      { path: '/pegar', element: <PastePage /> },
      { path: '/tu-anio', element: <YearPage /> },
      { path: '/completar', element: <CompletePage /> },
      { path: '/resumen', element: <SummaryPage /> },
      { path: '/quincenas', element: <QuincenasPage /> },
      { path: '/cobros', element: <ChargesPage /> },
      { path: '/garantias', element: <WarrantiesPage /> },
      { path: '/nomina', element: <PayrollPage /> },
      { path: '/reparto', element: <PaySplitPage /> },
      { path: '/tarjetas/quien-debe', element: <CardPotsPage /> },
      { path: '/tarjetas/quien-debe/:id', element: <CardPotPage /> },
      { path: '/hogar/juntos', element: <CouplePage /> },
      { path: '/bancos', element: <BanksPage /> },
      { path: '/etiquetas', element: <TagsPage /> },
      { path: '/a-tu-modo', element: <StylePage /> },
      { path: '/hojas', element: <SheetsPage /> },
      { path: '/hojas/:id', element: <SheetPage /> },
      { path: '/herramientas/invertir', element: <GrowthPage /> },
      { path: '/herramientas/plazo', element: <FixedTermPage /> },
      { path: '/inicio-a-tu-gusto', element: <HomeLayoutPage /> },
      { path: '/debes', element: <OwedPage /> },
      { path: '/niveles', element: <LevelsPage /> },
      { path: '/herramientas/gasolina', element: <GasPage /> },
      { path: '/herramientas/dividir', element: <SplitBillPage /> },
      { path: '/herramientas/aguinaldo', element: <AguinaldoPage /> },
      { path: '/herramientas/msi', element: <MsiPage /> },
      { path: '/herramientas/afore', element: <AforePage /> },
      { path: '/herramientas/me-lo-compro', element: <BuyCheckPage /> },
      { path: '/deseos', element: <WishlistPage /> },
      { path: '/ahorro', element: <AutoSavePage /> },
      { path: '/ajustes', element: <SettingsPage /> },
      { path: '/instalar', element: <InstallPage /> },
      { path: '/privacidad', element: <LegalPage doc="privacy" /> },
      { path: '/terminos', element: <LegalPage doc="terms" /> },
      { path: '*', element: <Navigate to="/" replace /> },
    ],
  },
]);

/** Texto compartido desde otra app (Web Share Target) o atajos: ?text=… / ?capture=1 / ?corriente=1 */
function useLaunchParams() {
  const ready = useData((s) => s.ready);
  useEffect(() => {
    if (!ready) return;
    const params = new URLSearchParams(location.search || location.hash.split('?')[1] || '');
    const text = [params.get('title'), params.get('text')].filter(Boolean).join(' ').trim();
    if (text || params.get('capture')) useUI.getState().openCapture(text);
    else if (params.get('corriente')) useUI.getState().setBalanceCheck(true);
    else return;
    history.replaceState(null, '', location.pathname + location.hash.split('?')[0]);
  }, [ready]);
}

export function App() {
  const status = useSession((s) => s.status);
  const ready = useData((s) => s.ready);
  const profile = useData((s) => s.profile);
  const locked = useUI((s) => s.locked);
  useThemeEffect();
  useAutoLock();
  useLaunchParams();
  useAutoSaveProcessor();
  useWidget();
  useScreenPrivacy();
  const migration = useCloudMigration();

  useEffect(() => {
    useSession.getState().init();
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      if (sessionStorage.getItem('fina:notice') === 'reset') {
        sessionStorage.removeItem('fina:notice');
        useUI.getState().pushToast({
          text: 'Listo: empezaste desde cero. Por 7 días puedes recuperar lo borrado en Ajustes.',
          tone: 'success',
          timeout: 9000,
        });
      }
    } catch {
      /* sin almacenamiento */
    }
    void refreshFxRates();
    void processDueRecurring();
    void processDueFinancing().catch(() => {});
    void processAutoReminders().catch(() => {});
    if (!isCapacitor()) return;
    void notifyIfUpdate();
    // Android: movimientos de las notificaciones del banco y avisos locales.
    void importPendingBankNotifications().catch(() => {});
    let stop: (() => void) | undefined;
    void listenBankNotifications().then((s) => (stop = s));
    const onResume = () =>
      document.visibilityState === 'visible' &&
      void importPendingBankNotifications().catch(() => {});
    document.addEventListener('visibilitychange', onResume);
    return () => {
      stop?.();
      document.removeEventListener('visibilitychange', onResume);
    };
  }, [ready]);

  let content;
  if (status === 'loading') content = <Splash />;
  else if (status === 'signedOut') content = <AuthScreen />;
  else if (status === 'verify') content = <VerifyEmailScreen />;
  else if (!ready) content = <Splash />;
  else if (migration.busy) content = <Splash message="Subiendo tus datos a la nube…" />;
  else if (!profile?.onboarded) content = <Onboarding />;
  else if (locked) content = <LockScreen />;
  else content = <RouterProvider router={router} />;

  return (
    <>
      {content}
      <Toasts />
      <IosInstallHint />
      <ConfirmHost />
      {migration.sheet}
      {isCapacitor() && <UpdateSheet />}
    </>
  );
}

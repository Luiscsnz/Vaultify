import { lazy, Suspense } from "react";
import { Route, Routes } from "react-router-dom";

import { AppShell } from "./components/layout/AppShell";
import { LoadingBlock } from "./components/ui/Spinner";
import { DashboardPage } from "./pages/DashboardPage";

// El resumen entra en el bundle inicial porque es la primera vista; el
// resto se carga al navegar.
const TransactionsPage = lazy(() =>
  import("./pages/TransactionsPage").then((m) => ({ default: m.TransactionsPage })),
);
const AccountsPage = lazy(() =>
  import("./pages/AccountsPage").then((m) => ({ default: m.AccountsPage })),
);
const CategoriesPage = lazy(() =>
  import("./pages/CategoriesPage").then((m) => ({ default: m.CategoriesPage })),
);
const BudgetsPage = lazy(() =>
  import("./pages/BudgetsPage").then((m) => ({ default: m.BudgetsPage })),
);
const GoalsPage = lazy(() =>
  import("./pages/GoalsPage").then((m) => ({ default: m.GoalsPage })),
);
const RecurringPage = lazy(() =>
  import("./pages/RecurringPage").then((m) => ({ default: m.RecurringPage })),
);
const ReportsPage = lazy(() =>
  import("./pages/ReportsPage").then((m) => ({ default: m.ReportsPage })),
);
const SettingsPage = lazy(() =>
  import("./pages/SettingsPage").then((m) => ({ default: m.SettingsPage })),
);
const NotFoundPage = lazy(() =>
  import("./pages/NotFoundPage").then((m) => ({ default: m.NotFoundPage })),
);

export function App() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route index element={<DashboardPage />} />
        <Route
          path="movimientos"
          element={
            <Suspense fallback={<LoadingBlock />}>
              <TransactionsPage />
            </Suspense>
          }
        />
        <Route
          path="cuentas"
          element={
            <Suspense fallback={<LoadingBlock />}>
              <AccountsPage />
            </Suspense>
          }
        />
        <Route
          path="categorias"
          element={
            <Suspense fallback={<LoadingBlock />}>
              <CategoriesPage />
            </Suspense>
          }
        />
        <Route
          path="presupuestos"
          element={
            <Suspense fallback={<LoadingBlock />}>
              <BudgetsPage />
            </Suspense>
          }
        />
        <Route
          path="metas"
          element={
            <Suspense fallback={<LoadingBlock />}>
              <GoalsPage />
            </Suspense>
          }
        />
        <Route
          path="recurrentes"
          element={
            <Suspense fallback={<LoadingBlock />}>
              <RecurringPage />
            </Suspense>
          }
        />
        <Route
          path="reportes"
          element={
            <Suspense fallback={<LoadingBlock />}>
              <ReportsPage />
            </Suspense>
          }
        />
        <Route
          path="ajustes"
          element={
            <Suspense fallback={<LoadingBlock />}>
              <SettingsPage />
            </Suspense>
          }
        />
        <Route
          path="*"
          element={
            <Suspense fallback={<LoadingBlock />}>
              <NotFoundPage />
            </Suspense>
          }
        />
      </Route>
    </Routes>
  );
}

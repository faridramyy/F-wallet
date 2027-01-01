import { Suspense, lazy, useEffect, useState } from "react";
import {
  Navigate,
  Route,
  Routes,
  matchPath,
  useLocation,
} from "react-router-dom";
import { Menu } from "lucide-react";
import { cn } from "cn";

import { AppSidebar } from "./components/layout/AppSidebar";
import { AppHeader } from "./components/layout/AppHeader";
import { MobileNavigation } from "./components/layout/MobileNavigation";
import { NotificationProvider } from "./components/providers/NotificationProvider";
import { AppDataProvider } from "./components/providers/AppDataProvider";
import { useAppData } from "./components/providers/useAppData";
import { useNotifications } from "./components/providers/useNotifications";
import { PageErrorBoundary } from "./components/common/PageErrorBoundary";
import { AddTransactionDialog } from "./components/transactions/AddTransactionDialog";
import { Button } from "./components/ui/button";
import { FullScreenMessage, Spinner } from "./components/ui/spinner";
import { NotFoundPage } from "./pages/NotFoundPage";
import { getStoredTheme, useTheme } from "./hooks/useTheme";
import { navigation } from "./lib/navigation";
import { amountsHidden, setAmountsHidden } from "./lib/privacy";

// Each page is its own chunk, downloaded the first time it is opened. The
// drag-and-drop library, for example, is only loaded by Accounts/Categories.
const lazyNamed = (load, name) =>
  lazy(() => load().then((module) => ({ default: module[name] })));

const DashboardPage = lazyNamed(
  () => import("./pages/DashboardPage"),
  "DashboardPage",
);
const TransactionsPage = lazyNamed(
  () => import("./pages/TransactionsPage"),
  "TransactionsPage",
);
const AccountsPage = lazyNamed(
  () => import("./pages/AccountsPage"),
  "AccountsPage",
);
const CategoryPage = lazyNamed(
  () => import("./pages/CategoryPage"),
  "CategoryPage",
);
const GroceriesPage = lazyNamed(
  () => import("./pages/GroceriesPage"),
  "GroceriesPage",
);
const SettingsPage = lazyNamed(
  () => import("./pages/SettingsPage"),
  "SettingsPage",
);

// Everything the user sees. It is rendered inside
// AppDataProvider, which has already started loading all of the user's data.
function AppShell() {
  const location = useLocation();
  const {
    settings,
    setSettings,
    accounts,
    categories,
    createTransaction,
    updateTransaction,
    createTransfer,
    updateTransfer,
    loading,
    error,
    reload,
  } = useAppData();

  // null = closed, {} = adding, { transaction } = editing
  const [transactionDialog, setTransactionDialog] = useState(null);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [themePreview, setThemePreview] = useState(null);
  // Kept in lib/privacy.js for the formatters; the state redraws the app.
  const [hideAmounts, setHideAmounts] = useState(amountsHidden);
  const { toast } = useNotifications();

  // The theme comes from the database. An unsaved preview from the settings
  // page wins until it is saved or discarded, and is not remembered.
  useTheme(
    themePreview ?? settings?.theme ?? getStoredTheme(),
    themePreview === null,
  );

  // A failed load shows a "Try again" screen; the reason goes in a toast.
  useEffect(() => {
    if (error) toast.error(error);
  }, [error, toast]);

  // "/" is on its way to the dashboard.
  const path = location.pathname === "/" ? "/dashboard" : location.pathname;
  const page = navigation.find((item) => matchPath(item.path, path));

  const editingTransaction = transactionDialog?.transaction ?? null;

  // Transfers have their own endpoints; income and expense share the rest.
  const handleSaveTransaction = (body, { isTransfer }) => {
    const id = editingTransaction?.transaction_id;

    if (isTransfer) {
      return id ? updateTransfer(id, body) : createTransfer(body);
    }
    return id ? updateTransaction(id, body) : createTransaction(body);
  };

  function toggleAmounts() {
    setAmountsHidden(!hideAmounts);
    setHideAmounts(!hideAmounts);
  }

  if (!page) return <NotFoundPage />;

  // Nothing renders until all of the user's data has arrived, so pages never
  // have to show their own loading states.
  if (loading) {
    return <FullScreenMessage spinner message="Loading your data..." />;
  }

  if (error) {
    return (
      <FullScreenMessage message="We couldn't load your data.">
        <Button variant="outline" onClick={reload}>
          Try again
        </Button>
      </FullScreenMessage>
    );
  }

  const contentOffset = sidebarOpen ? "md:pl-62" : "md:pl-19";

  return (
    <>
      <div className="min-h-screen bg-background text-foreground">
        <AppSidebar sidebarOpen={sidebarOpen} />
        <MobileNavigation />

        <Button
          variant="outline"
          size="icon-sm"
          onClick={() => setSidebarOpen((open) => !open)}
          aria-label={sidebarOpen ? "Collapse sidebar" : "Expand sidebar"}
          aria-expanded={sidebarOpen}
          className={cn(
            "fixed top-8 z-40 hidden -translate-x-1/2 rounded-full bg-card text-muted-foreground shadow-sm transition-all duration-200 md:inline-flex",
            sidebarOpen ? "left-62" : "left-19",
          )}
        >
          <Menu />
        </Button>

        <main
          className={cn(
            "min-h-screen transition-all duration-200",
            contentOffset,
          )}
        >
          <AppHeader
            title={page.label}
            hideAmounts={hideAmounts}
            onToggleAmounts={toggleAmounts}
            onAddTransaction={() => setTransactionDialog({})}
          />

          <div className="mx-auto w-full max-w-400 p-5 pb-28 sm:p-8 sm:pb-28 md:pb-8 lg:p-10">
            <PageErrorBoundary path={location.pathname}>
              <Suspense
                fallback={
                  <div className="flex justify-center py-24">
                    <Spinner />
                  </div>
                }
              >
                <Routes>
                  <Route path="/dashboard" element={<DashboardPage />} />
                  <Route
                    path="/transactions"
                    element={
                      <TransactionsPage
                        onEdit={(transaction) =>
                          setTransactionDialog({ transaction })
                        }
                      />
                    }
                  />
                  <Route path="/accounts" element={<AccountsPage />} />
                  <Route path="/categories" element={<CategoryPage />} />
                  <Route path="/groceries" element={<GroceriesPage />} />
                  <Route
                    path="/settings"
                    element={
                      <SettingsPage
                        settings={settings}
                        onSaved={setSettings}
                        onThemePreview={setThemePreview}
                        onRetry={reload}
                      />
                    }
                  />
                  <Route
                    path="/"
                    element={<Navigate to="/dashboard" replace />}
                  />
                </Routes>
              </Suspense>
            </PageErrorBoundary>
          </div>
        </main>

        {transactionDialog && (
          <AddTransactionDialog
            transaction={editingTransaction}
            accounts={accounts}
            categories={categories}
            onClose={() => setTransactionDialog(null)}
            onSave={handleSaveTransaction}
          />
        )}
      </div>
    </>
  );
}

// Toasts and confirm dialogs work on every screen, including the "couldn't
// load your data" screen.
export default function App() {
  return (
    <NotificationProvider>
      <AppDataProvider>
        <AppShell />
      </AppDataProvider>
    </NotificationProvider>
  );
}

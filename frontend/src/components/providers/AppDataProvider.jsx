import { useEffect, useRef, useState } from "react";

import { AppDataContext } from "./contexts";
import { createApi } from "../../lib/api";
import { configureDates } from "../../lib/date-settings";
import { removeById, replaceById } from "../../lib/collections";
import {
  HISTORY_MONTHS,
  getMonthContext,
  shiftMonth,
} from "../../lib/analytics";

const TRANSACTIONS_PAGE_SIZE = 50;

// The dashboard can analyse any of the last SELECTABLE_MONTHS months, each
// with a CASH_FLOW_MONTHS cash-flow chart, so the first load fetches
// HISTORY_MONTHS of history (in pages of 200, the API maximum). Older history
// is paged in with "Load more".
const WINDOW_PAGE_SIZE = 200;
const MAX_WINDOW_PAGES = 25;

async function loadTransactionWindow(api) {
  const { current } = getMonthContext();
  const since = `${shiftMonth(current.year, current.month, 1 - HISTORY_MONTHS).key}-01`;

  let transactions = [];
  let hasMore = true;

  for (let page = 0; page < MAX_WINDOW_PAGES && hasMore; page += 1) {
    const { data } = await api.get(
      `/transactions?limit=${WINDOW_PAGE_SIZE}&offset=${transactions.length}`,
    );

    transactions = transactions.concat(data.transactions);
    hasMore = Boolean(data.pagination?.has_more);

    // Newest first, so once a page reaches past the window we have it all.
    if (transactions.at(-1)?.transaction_date < since) break;
  }

  return { transactions, hasMore };
}

// Newest first. The API already sorts this way, but after a local add or edit
// the order has to be restored.
const sortTransactions = (list) =>
  [...list].sort(
    (a, b) =>
      b.transaction_date.localeCompare(a.transaction_date) ||
      b.created_at.localeCompare(a.created_at),
  );

// Loads everything the signed-in user owns (GET /bootstrap plus at least the
// last HISTORY_MONTHS of transactions, in parallel) and keeps it in state for the
// whole app.
//
// Pages read the data with useAppData() instead of fetching it themselves.
// After a create/update/delete, a page calls the matching setter so the
// shared copy stays correct without another request.
export function AppDataProvider({ children }) {
  const api = createApi();

  const [settings, setSettingsState] = useState(null);
  const [accounts, setAccounts] = useState([]);
  const [archivedAccounts, setArchivedAccounts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [archivedCategories, setArchivedCategories] = useState([]);
  const [budgets, setBudgets] = useState([]);
  // { stores, products, prices }
  const [groceries, setGroceries] = useState(null);
  // { rules, upcoming }
  const [recurring, setRecurring] = useState(null);
  const [reminders, setReminders] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [hasMoreTransactions, setHasMoreTransactions] = useState(false);
  const [loadingMoreTransactions, setLoadingMoreTransactions] = useState(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Dates everywhere follow the settings, so both change together.
  const setSettings = (next) => {
    configureDates(next);
    setSettingsState(next);
  };

  // Bumped by reload() to run the load effect again.
  const [reloadKey, setReloadKey] = useState(0);

  // The load in progress, tagged with the reloadKey it was started for.
  // React StrictMode runs effects twice in development; reusing the same
  // request means the API is still called only once per start or retry.
  const inFlight = useRef(null);

  useEffect(() => {
    // Ignore a response that arrives after this effect was cleaned up
    // (a retry, or StrictMode's extra dev-mode run).
    let cancelled = false;

    if (inFlight.current?.key !== reloadKey) {
      inFlight.current = {
        key: reloadKey,
        request: Promise.all([
          api.get("/bootstrap"),
          loadTransactionWindow(api),
        ]),
      };
    }
    const { request } = inFlight.current;

    async function load() {
      try {
        const [bootstrap, firstWindow] = await request;
        const data = bootstrap.data;
        // Opening the app just posted recurring transactions, which the
        // parallel request may have missed.
        const transactionWindow =
          data.posted > 0 ? await loadTransactionWindow(api) : firstWindow;
        if (cancelled) return;

        setSettings(data.settings);
        setAccounts(data.accounts);
        setArchivedAccounts(data.archived_accounts);
        setCategories(data.categories);
        setArchivedCategories(data.archived_categories);
        setBudgets(data.budgets);
        setGroceries(data.groceries);
        setRecurring(data.recurring);
        setReminders(data.reminders);
        setTransactions(transactionWindow.transactions);
        setHasMoreTransactions(transactionWindow.hasMore);
      } catch (err) {
        if (cancelled) return;

        console.error("Failed to load app data:", err);
        setError(err.message || "Unable to load your data.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();

    return () => {
      cancelled = true;
    };

    // Load once (and again per retry); `api` is new on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reloadKey]);

  // Used by the "Try again" button after a failed load.
  const reload = () => {
    setLoading(true);
    setError(null);
    setReloadKey((key) => key + 1);
  };

  const loadMoreTransactions = async () => {
    setLoadingMoreTransactions(true);

    try {
      const { data } = await api.get(
        `/transactions?limit=${TRANSACTIONS_PAGE_SIZE}&offset=${transactions.length}`,
      );

      setTransactions((current) => {
        const known = new Set(current.map((item) => item.transaction_id));
        const fresh = data.transactions.filter(
          (item) => !known.has(item.transaction_id),
        );

        return sortTransactions([...current, ...fresh]);
      });

      setHasMoreTransactions(Boolean(data.pagination?.has_more));
    } finally {
      setLoadingMoreTransactions(false);
    }
  };

  // Account balances include every posted transaction, so they are fetched
  // again after a transaction changes. A failure here only leaves balances
  // stale until the next load; the transaction itself was saved.
  const refreshAccounts = () =>
    api
      .get("/accounts")
      .then(({ data }) => setAccounts(data.accounts))
      .catch((error) => console.error("Failed to refresh balances:", error));

  // Sends a change to a recurring transaction. The API answers with the whole
  // new schedule, and says when it added transactions that are due.
  const saveRecurring = async (method, path, body) => {
    const { data } = await api[method](`/recurring${path}`, body);

    setRecurring({ rules: data.rules, upcoming: data.upcoming });

    if (data.posted > 0) {
      const loaded = await loadTransactionWindow(api);
      setTransactions(loaded.transactions);
      setHasMoreTransactions(loaded.hasMore);
      refreshAccounts();
    }
  };

  // Without an id, dismisses all of them.
  const dismissReminder = async (reminderId) => {
    await api.delete(reminderId ? `/reminders/${reminderId}` : "/reminders");
    setReminders((current) =>
      reminderId ? removeById(current, "reminder_id", reminderId) : [],
    );
  };

  const createTransaction = async (body) => {
    const { data } = await api.post("/transactions", body);

    setTransactions((current) =>
      sortTransactions([data.transaction, ...current]),
    );
    refreshAccounts();
  };

  const updateTransaction = async (transactionId, changes) => {
    const { data } = await api.patch(`/transactions/${transactionId}`, changes);

    setTransactions((current) =>
      sortTransactions(
        replaceById(current, "transaction_id", data.transaction),
      ),
    );
    refreshAccounts();
  };

  // Re-reads one transaction (e.g. an expense whose refunded total changed).
  // Skipped quietly if it is not loaded or no longer exists.
  const refreshTransaction = (transactionId) =>
    api
      .get(`/transactions/${transactionId}`)
      .then(({ data }) =>
        setTransactions((current) =>
          replaceById(current, "transaction_id", data.transaction),
        ),
      )
      .catch(() => {});

  // Adds or replaces a saved transaction, then refreshes what depends on it.
  const applySaved = (saved, { isNew }) => {
    setTransactions((current) =>
      sortTransactions(
        isNew
          ? [saved, ...current]
          : replaceById(current, "transaction_id", saved),
      ),
    );
    refreshAccounts();
    if (saved.original_transaction_id) {
      refreshTransaction(saved.original_transaction_id);
    }
  };

  const deleteTransaction = async (transactionId) => {
    const deleted = transactions.find(
      (item) => item.transaction_id === transactionId,
    );

    await api.delete(`/transactions/${transactionId}`);

    setTransactions((current) =>
      removeById(current, "transaction_id", transactionId),
    );
    refreshAccounts();
    if (deleted?.original_transaction_id) {
      refreshTransaction(deleted.original_transaction_id);
    }
  };

  // Transfers between two accounts:
  //   { from_account_id, to_account_id, amount_cents, transaction_date, ... }
  const createTransfer = async (body) => {
    const { data } = await api.post("/transactions/transfers", body);
    applySaved(data.transaction, { isNew: true });
  };

  const updateTransfer = async (transactionId, changes) => {
    const { data } = await api.patch(
      `/transactions/transfers/${transactionId}`,
      changes,
    );
    applySaved(data.transaction, { isNew: false });
  };

  // Refunds of an expense: { amount_cents, transaction_date, account_id?, ... }
  const createRefund = async (expenseId, body) => {
    const { data } = await api.post(`/transactions/${expenseId}/refunds`, body);
    applySaved(data.transaction, { isNew: true });
  };

  const updateRefund = async (refundId, changes) => {
    const { data } = await api.patch(
      `/transactions/refunds/${refundId}`,
      changes,
    );
    applySaved(data.transaction, { isNew: false });
  };

  const value = {
    settings,
    setSettings,
    // The user's display currency, for every amount that has no account.
    currency: settings?.currency ?? "CAD",
    accounts,
    setAccounts,
    archivedAccounts,
    setArchivedAccounts,
    categories,
    setCategories,
    archivedCategories,
    setArchivedCategories,
    budgets,
    setBudgets,
    groceries,
    setGroceries,
    recurring,
    saveRecurring,
    reminders,
    dismissReminder,
    transactions,
    hasMoreTransactions,
    loadingMoreTransactions,
    loadMoreTransactions,
    createTransaction,
    updateTransaction,
    deleteTransaction,
    applySaved,
    createTransfer,
    updateTransfer,
    createRefund,
    updateRefund,
    loading,
    error,
    reload,
  };

  return (
    <AppDataContext.Provider value={value}>{children}</AppDataContext.Provider>
  );
}

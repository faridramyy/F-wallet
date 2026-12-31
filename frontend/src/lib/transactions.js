import { api } from "./api";
import { HISTORY_MONTHS, getMonthContext, shiftMonth } from "./analytics";

// The dashboard can analyse any of the last SELECTABLE_MONTHS months, each
// with a CASH_FLOW_MONTHS cash-flow chart, so the first load fetches
// HISTORY_MONTHS of history (in pages of 200, the API maximum). Older history
// is paged in with "Load more".
const WINDOW_PAGE_SIZE = 200;
const MAX_WINDOW_PAGES = 25;

export async function loadTransactionWindow() {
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
export const sortTransactions = (list) =>
  [...list].sort(
    (a, b) =>
      b.transaction_date.localeCompare(a.transaction_date) ||
      b.created_at.localeCompare(a.created_at),
  );

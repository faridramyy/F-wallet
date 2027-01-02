// Records shaped like the API's. Each takes the fields that matter to a test.

export const settings = {
  currency: "CAD",
  timezone: "America/Toronto",
  date_format: "YYYY-MM-DD",
  theme: "light",
  notify_recurring_reminders: true,
  notify_budget_thresholds: true,
  notify_apple_pay_failures: true,
  notify_unknown_cards: true,
  notify_unmatched_accounts: true,
  notify_monthly_reports: true,
  recurring_generation_window_days: 7,
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
};

export const account = (fields = {}) => ({
  account_id: "10000000-0000-4000-8000-000000000001",
  account_name: "Chequing",
  account_type: "checking",
  institution_name: null,
  currency: "CAD",
  opening_balance_cents: "0",
  entries_total_cents: "0",
  credit_limit_cents: null,
  card_last_four: null,
  statement_closing_day: null,
  payment_due_day: null,
  include_in_net_worth: true,
  is_archived: false,
  archived_at: null,
  notes: null,
  display_order: 0,
  ...fields,
});

export const visa = account({
  account_id: "10000000-0000-4000-8000-000000000002",
  account_name: "Visa",
  account_type: "credit_card",
  credit_limit_cents: "100000",
  card_last_four: "1234",
  display_order: 1,
});

export const category = (fields = {}) => ({
  category_id: "20000000-0000-4000-8000-000000000001",
  category_name: "Food",
  category_type: "expense",
  parent_category_id: null,
  default_account_id: null,
  is_archived: false,
  archived_at: null,
  notes: null,
  display_order: 0,
  ...fields,
});

export const transaction = (fields = {}) => ({
  transaction_id: "30000000-0000-4000-8000-000000000001",
  transaction_type: "expense",
  status: "posted",
  amount_cents: 1299,
  refunded_cents: 0,
  transaction_date: "2026-06-10",
  description: null,
  merchant: "Metro",
  notes: null,
  category_id: "20000000-0000-4000-8000-000000000001",
  category_name: "Food",
  account_id: "10000000-0000-4000-8000-000000000001",
  account_name: "Chequing",
  to_account_id: null,
  to_account_name: null,
  original_transaction_id: null,
  original_title: null,
  created_at: "2026-06-10T12:00:00Z",
  ...fields,
});

export const budget = (fields = {}) => ({
  budget_id: "40000000-0000-4000-8000-000000000001",
  start_date: "2026-06-01",
  end_date: "2026-06-30",
  name: null,
  resets_monthly: false,
  allocations: [
    {
      budget_category_id: "41000000-0000-4000-8000-000000000001",
      category_id: "20000000-0000-4000-8000-000000000001",
      category_name: "Food",
      category_type: "expense",
      category_is_archived: false,
      allocated_cents: "10000",
    },
  ],
  ...fields,
});

export const bootstrap = (fields = {}) => ({
  user: { user_id: "me", email: "me@example.com" },
  settings,
  accounts: [account(), visa],
  archived_accounts: [],
  categories: [category()],
  archived_categories: [],
  budgets: [],
  groceries: { stores: [], products: [], prices: [], list: [] },
  recurring: { rules: [], upcoming: [] },
  reminders: [],
  posted: 0,
  ...fields,
});

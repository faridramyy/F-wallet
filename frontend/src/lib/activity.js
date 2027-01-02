import { formatDateKey } from "./formatters";
import { capitalize } from "./text";

// What the activity log calls a changed field. Fields the app sets by itself
// are not here, so they are not shown.
const FIELD_LABELS = {
  account_ids: "account",
  account_id: "account",
  account_name: "name",
  account_type: "type",
  amount_cents: "amount",
  brand: "brand",
  card_last_four: "card digits",
  category_id: "category",
  category_limits: "category limits",
  category_name: "name",
  category_type: "type",
  credit_limit_cents: "credit limit",
  currency: "currency",
  date_format: "date format",
  default_account_id: "default account",
  description: "description",
  end_condition: "when it ends",
  end_date: "end date",
  frequency: "frequency",
  include_in_net_worth: "counted in net worth",
  institution_name: "bank",
  is_sale: "sale",
  location: "location",
  merchant: "merchant",
  name: "name",
  notes: "notes",
  notify_apple_pay_failures: "Apple Pay notifications",
  notify_budget_thresholds: "budget alerts",
  notify_monthly_reports: "monthly report notifications",
  notify_recurring_reminders: "recurring reminders",
  notify_unknown_cards: "unknown card notifications",
  notify_unmatched_accounts: "unmatched account notifications",
  observed_on: "date",
  occurrence_limit: "number of times",
  opening_balance_cents: "opening balance",
  package_quantity: "size",
  package_unit: "unit",
  parent_category_id: "parent category",
  payment_due_day: "payment due day",
  price_cents: "price",
  product_id: "product",
  product_name: "name",
  recurring_generation_window_days: "days created ahead",
  reminder_days_before: "reminder days",
  reminder_enabled: "reminder",
  resets_monthly: "monthly reset",
  start_date: "start date",
  statement_closing_day: "statement day",
  store_id: "store",
  store_name: "name",
  theme: "theme",
  timezone: "timezone",
  transaction_date: "date",
  unit_kind: "unit",
};

// "Expense created: Corner Cafe"
export function activityTitle({ action, entity_type, new_values, details }) {
  const type = details?.transaction_type ?? entity_type;
  const name = new_values?.name ?? details?.description ?? details?.merchant;

  return `${capitalize(`${type} ${action}`)}${name ? `: ${name}` : ""}`;
}

// Which record it was: "Food · Visa · 2026-06-12"
export function activityDetails({ details }) {
  if (!details) return "";

  return [
    details.category_name,
    details.account_name,
    details.store_name,
    details.frequency && capitalize(details.frequency.replaceAll("_", " ")),
    details.date && formatDateKey(details.date),
    details.start_date &&
      `${formatDateKey(details.start_date)} – ${formatDateKey(details.end_date)}`,
  ]
    .filter(Boolean)
    .join(" · ");
}

// What an update changed: "amount, category"
export const activityChanges = ({ new_values: values }) =>
  [
    ...new Set(
      (values?.changed ?? []).map((key) => FIELD_LABELS[key]).filter(Boolean),
    ),
  ].join(", ");

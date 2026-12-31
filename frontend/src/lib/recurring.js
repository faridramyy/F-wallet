import {
  firstOccurrence,
  isFinished,
  nextOccurrence,
} from "../../../shared/schedule.js";
import { FREQUENCIES } from "./validation";

const FREQUENCY_LABELS = {
  daily: "Every day",
  weekly: "Every week",
  biweekly: "Every 2 weeks",
  monthly: "Every month",
  every_two_months: "Every 2 months",
  quarterly: "Every 3 months",
  every_six_months: "Every 6 months",
  yearly: "Every year",
};

export const frequencyLabel = (frequency) => FREQUENCY_LABELS[frequency];

export const FREQUENCY_OPTIONS = FREQUENCIES.map((value) => ({
  value,
  label: FREQUENCY_LABELS[value],
}));

// Recurring transactions that will happen up to `to` ("YYYY-MM-DD"), shaped
// like transactions: those the server has already scheduled, then the later
// dates of each active rule. Rules on an archived account or category wait,
// so they are left out.
export function plannedTransactions({ recurring, accounts, categories, to }) {
  const planned = recurring.upcoming.filter((t) => t.transaction_date <= to);

  for (const rule of recurring.rules) {
    const account = accounts.find((a) => a.account_id === rule.account_id);
    const category = categories.find((c) => c.category_id === rule.category_id);
    if (rule.status !== "active" || !account || !category) continue;

    const next = { ...rule };
    while (next.next_occurrence_date <= to && !isFinished(next)) {
      const date = next.next_occurrence_date;
      planned.push({
        transaction_id: `${rule.recurring_rule_id}:${date}`,
        transaction_date: date,
        transaction_type: rule.transaction_type,
        amount_cents: rule.amount_cents,
        description: rule.description,
        merchant: rule.merchant,
        category_name: category.category_name,
        account_name: account.account_name,
      });
      next.generated_occurrences += 1;
      next.next_occurrence_date = nextOccurrence(
        rule.start_date,
        rule.frequency,
        date,
      );
    }
  }

  return planned;
}

// The next dates a rule being filled in would happen on, `max` at most.
//   from:      no dates before this one
//   generated: how many times it already happened
export function nextDates(form, { from, generated = 0, max = 3 }) {
  if (!form.start_date) return [];

  const rule = {
    ...form,
    // Not filled in yet: no end.
    end_date: form.end_date || undefined,
    occurrence_limit: Number(form.occurrence_limit) || Infinity,
    generated_occurrences: generated,
    next_occurrence_date: firstOccurrence(
      form.start_date,
      form.frequency,
      from,
    ),
  };
  const dates = [];

  while (dates.length < max && !isFinished(rule)) {
    dates.push(rule.next_occurrence_date);
    rule.generated_occurrences += 1;
    rule.next_occurrence_date = nextOccurrence(
      rule.start_date,
      rule.frequency,
      rule.next_occurrence_date,
    );
  }

  return dates;
}

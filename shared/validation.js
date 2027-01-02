// Validation rules that must match in the browser and on the server.
//
// The API validates request bodies with these schemas
// (backend/src/modules/*/*.schema.js), and the forms check the same body with
// the same schema before sending it (frontend/src/lib/validation.js).
//
// Rules that stay on one side, on purpose:
//   Server: URL ids and query strings, ownership, uniqueness, overlapping
//     budgets, how much of an expense can still be refunded.
//   Browser: turning typed text ("12.50") into cents, and the short lists
//     of currencies and timezones offered.
import { z } from "zod";

// ---------------------------------------------------------------- limits

export const LIMITS = {
  name: 100,
  productName: 150,
  location: 150,
  merchant: 150,
  description: 255,
  notes: 2000,
  dayOfMonth: { min: 1, max: 31 },
  recurringWindowDays: { min: 1, max: 90 },
  occurrences: { min: 1, max: 1000 },
};

export const ACCOUNT_TYPES = ["checking", "savings", "credit_card", "cash"];
const CATEGORY_TYPES = ["income", "expense"];
export const DATE_FORMATS = ["YYYY-MM-DD", "MM/DD/YYYY", "DD/MM/YYYY"];
export const FREQUENCIES = [
  "daily",
  "weekly",
  "biweekly",
  "monthly",
  "every_two_months",
  "quarterly",
  "every_six_months",
  "yearly",
];
const END_CONDITIONS = ["never", "end_date", "occurrence_count"];
const REMINDER_DAYS = [0, 1, 3, 7];
export const THEMES = ["light", "dark", "system"];
// Days a new API token lasts; null means it never expires.
export const TOKEN_LIFETIMES_DAYS = [30, 90, 365];

// Which package units each kind of product may be priced in. Prices are
// compared per kg (weight), per L (volume) or per item (count).
export const UNIT_KINDS = {
  weight: ["g", "kg", "lb", "oz"],
  volume: ["ml", "l"],
  count: ["each"],
};

export const PACKAGE_UNITS = Object.values(UNIT_KINDS).flat();

export const unitKindOf = (packageUnit) =>
  Object.keys(UNIT_KINDS).find((kind) =>
    UNIT_KINDS[kind].includes(packageUnit),
  );

// -------------------------------------------------------------- building blocks

const tooLong = (label, max) => `${label} can have at most ${max} characters`;

const requiredText = (label, max) =>
  z
    .string()
    .trim()
    .min(1, `${label} is required`)
    .max(max, tooLong(label, max));

const optionalText = (label, max) =>
  z.string().trim().max(max, tooLong(label, max)).nullable().optional();

const notes = optionalText("Notes", LIMITS.notes);

const id = (message) => z.string().uuid(message);

// Money is always integer cents. 19.99 dollars is sent as 1999.
const cents = z.number().int().safe();
const positiveCents = cents.positive("Enter an amount greater than zero");
const nonNegativeCents = cents.nonnegative("The amount can't be negative");

const currency = z.string().regex(/^[A-Z]{3}$/, "Use a 3-letter currency code");

const wholeNumber = (label, { min, max }) => {
  const message = `${label} must be a whole number from ${min} to ${max}`;
  return z.number(message).int(message).min(min, message).max(max, message);
};

const dayOfMonth = (label) =>
  wholeNumber(label, LIMITS.dayOfMonth).nullable().optional();

// "2026-11-22" and nothing else. We also check the date really exists,
// because the regex alone would accept "2026-02-31".
const isRealDate = (value) => {
  const parsed = new Date(`${value}T00:00:00Z`);

  return (
    !Number.isNaN(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === value
  );
};

export const dateString = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use the format YYYY-MM-DD")
  .refine(isRealDate, "Enter a real calendar date");

// Neither side knows the other's timezone, so this accepts any date that is
// already today somewhere on Earth (UTC+14). The date picker is stricter: it
// stops at the user's own today.
const pastOrToday = dateString.refine(
  (value) =>
    value <=
    new Date(Date.now() + 14 * 60 * 60 * 1000).toISOString().slice(0, 10),
  "The date can't be in the future",
);

// The body of a POST with these fields, and of a PATCH with some of them.
// `rules` are [check, options] pairs that must also hold in a PATCH.
const bodies = (fields, noun, rules = []) => {
  const withRules = (schema) =>
    rules.reduce((result, rule) => result.refine(...rule), schema);

  return {
    create: withRules(z.object(fields).strict()),
    update: withRules(
      z
        .object(fields)
        .partial()
        .strict()
        .refine((data) => Object.keys(data).length > 0, {
          message: `At least one ${noun} field must be provided`,
        }),
    ),
  };
};

// -------------------------------------------------------------- accounts

const creditCardOnly = [
  ["credit_limit_cents", "A credit limit"],
  ["card_last_four", "A card number"],
  ["statement_closing_day", "A statement closing day"],
  ["payment_due_day", "A payment due day"],
].map(([field, label]) => [
  (data) =>
    data.account_type === undefined ||
    data.account_type === "credit_card" ||
    data[field] == null,
  { path: [field], message: `${label} is only allowed for credit cards` },
]);

export const accountBody = bodies(
  {
    account_name: requiredText("Account name", LIMITS.name),
    account_type: z.enum(ACCOUNT_TYPES, "Choose an account type"),
    institution_name: optionalText("Financial institution", LIMITS.name),
    currency: currency.optional(),
    opening_balance_cents: cents.optional(),
    credit_limit_cents: nonNegativeCents.nullable().optional(),
    card_last_four: z
      .string()
      .regex(/^\d{4}$/, "Enter exactly the last four digits of the card")
      .nullable()
      .optional(),
    statement_closing_day: dayOfMonth("Statement closing day"),
    payment_due_day: dayOfMonth("Payment due day"),
    include_in_net_worth: z.boolean().optional(),
    notes,
  },
  "account",
  creditCardOnly,
);

// ------------------------------------------------------------ categories

export const categoryBody = bodies(
  {
    category_name: requiredText("Category name", LIMITS.name),
    category_type: z.enum(CATEGORY_TYPES, "Choose a category type"),
    parent_category_id: id("Choose a parent category").nullable().optional(),
    default_account_id: id("Choose an account").nullable().optional(),
    notes,
  },
  "category",
);

// --------------------------------------------------------------- budgets

export const budgetBody = bodies(
  {
    start_date: dateString,
    end_date: dateString,
    name: optionalText("Budget name", LIMITS.name),
    // Limits apply to each month from start_date, not to the whole period.
    resets_monthly: z.boolean().optional(),
  },
  "budget",
  [
    [
      (data) => !data.start_date === !data.end_date,
      { message: "Send start_date and end_date together" },
    ],
    [
      (data) =>
        !data.start_date || !data.end_date || data.end_date >= data.start_date,
      {
        path: ["end_date"],
        message: "The end date can't be before the start date",
      },
    ],
  ],
);

export const allocationsBody = z
  .object({
    allocations: z.array(
      z
        .object({
          category_id: id("Choose a category"),
          allocated_cents: nonNegativeCents,
        })
        .strict(),
    ),
  })
  .strict()
  .refine(
    (data) =>
      new Set(data.allocations.map((item) => item.category_id)).size ===
      data.allocations.length,
    { message: "A category can only appear once in a budget" },
  );

// ---------------------------------------------------------- transactions

export const transactionBody = bodies(
  {
    // Transfers and refunds have their own bodies below.
    transaction_type: z.enum(CATEGORY_TYPES, "Choose income or expense"),
    account_id: id("Choose an account"),
    category_id: id("Choose a category").nullable().optional(),
    amount_cents: positiveCents,
    transaction_date: dateString,
    description: optionalText("Description", LIMITS.description),
    merchant: optionalText("Merchant", LIMITS.merchant),
    notes,
  },
  "transaction",
);

// Money moving between two of the user's own accounts.
export const transferBody = bodies(
  {
    from_account_id: id("Choose the account to move money from"),
    to_account_id: id("Choose the account to move money to"),
    amount_cents: positiveCents,
    // What arrives, in the currency of the "to" account. Only for accounts
    // with different currencies, where the server requires it.
    to_amount_cents: positiveCents.optional(),
    transaction_date: dateString,
    description: optionalText("Description", LIMITS.description),
    notes,
  },
  "transfer",
  [
    [
      (data) =>
        !data.from_account_id ||
        !data.to_account_id ||
        data.from_account_id !== data.to_account_id,
      { path: ["to_account_id"], message: "Choose two different accounts" },
    ],
  ],
);

// Money returned for an expense.
export const refundBody = bodies(
  {
    // Defaults to the account the expense was paid from.
    account_id: id("Choose the account the money went back to").optional(),
    amount_cents: positiveCents,
    transaction_date: dateString,
    description: optionalText("Description", LIMITS.description),
    notes,
  },
  "refund",
);

// A transaction that repeats. Always sent whole, also when editing, because
// the end condition decides which of its fields may be set.
export const recurringBody = z
  .object({
    transaction_type: z.enum(CATEGORY_TYPES, "Choose income or expense"),
    account_id: id("Choose an account"),
    category_id: id("Choose a category"),
    amount_cents: positiveCents,
    description: optionalText("Description", LIMITS.description),
    merchant: optionalText("Merchant", LIMITS.merchant),
    notes,
    frequency: z.enum(FREQUENCIES, "Choose how often it repeats"),
    start_date: dateString,
    end_condition: z.enum(END_CONDITIONS, "Choose when it ends"),
    end_date: dateString.nullable().optional(),
    occurrence_limit: wholeNumber("Number of times", LIMITS.occurrences)
      .nullable()
      .optional(),
    reminder_enabled: z.boolean(),
    reminder_days_before: z.literal(REMINDER_DAYS, "Choose when to remind you"),
  })
  .strict()
  .refine((data) => (data.end_condition === "end_date") === !!data.end_date, {
    path: ["end_date"],
    message: "Choose an end date",
  })
  .refine(
    (data) =>
      (data.end_condition === "occurrence_count") === !!data.occurrence_limit,
    { path: ["occurrence_limit"], message: "Enter how many times it repeats" },
  )
  .refine((data) => !data.end_date || data.end_date >= data.start_date, {
    path: ["end_date"],
    message: "The end date can't be before the start date",
  });

// ------------------------------------------------------------- groceries

export const storeBody = bodies(
  {
    store_name: requiredText("Store name", LIMITS.name),
    location: optionalText("Location", LIMITS.location),
    notes,
  },
  "store",
);

export const productBody = bodies(
  {
    product_name: requiredText("Product name", LIMITS.productName),
    brand: optionalText("Brand", LIMITS.name),
    unit_kind: z.enum(Object.keys(UNIT_KINDS), "Choose how it is measured"),
    notes,
  },
  "product",
);

// numeric(10, 3): up to 7 digits before the point and 3 after.
const packageQuantity = z
  .number("Enter a valid package size")
  .positive("Enter a package size greater than zero")
  .max(9_999_999.999, "The package size is too large")
  .refine(
    (value) => Math.abs(value * 1000 - Math.round(value * 1000)) < 1e-6,
    "The package size can have at most 3 decimal places",
  );

export const priceBody = bodies(
  {
    product_id: id("Choose a product"),
    store_id: id("Choose a store"),
    price_cents: positiveCents,
    package_quantity: packageQuantity,
    package_unit: z.enum(PACKAGE_UNITS, "Choose a unit"),
    is_sale: z.boolean().optional(),
    observed_on: pastOrToday,
    notes,
  },
  "price",
);

// A product on the shopping list. price_id is the price logged when ticking it.
export const groceryListBody = z
  .object({
    is_checked: z.boolean(),
    price_id: id("Choose a price").nullable().optional(),
  })
  .strict()
  .refine((data) => data.is_checked || !data.price_id, {
    path: ["price_id"],
    message: "Only a ticked product has a price",
  });

// -------------------------------------------------- settings and API tokens

const isTimezone = (value) => {
  try {
    new Intl.DateTimeFormat("en-CA", { timeZone: value });
    return true;
  } catch {
    return false;
  }
};

export const settingsBody = bodies(
  {
    currency,
    timezone: requiredText("Timezone", 100).refine(
      isTimezone,
      "Choose a timezone",
    ),
    date_format: z.enum(DATE_FORMATS, "Choose a date format"),
    theme: z.enum(THEMES, "Choose a theme"),
    notify_recurring_reminders: z.boolean(),
    notify_budget_thresholds: z.boolean(),
    notify_apple_pay_failures: z.boolean(),
    notify_unknown_cards: z.boolean(),
    notify_unmatched_accounts: z.boolean(),
    notify_monthly_reports: z.boolean(),
    recurring_generation_window_days: wholeNumber(
      "Create ahead",
      LIMITS.recurringWindowDays,
    ),
  },
  "settings",
).update;

export const apiTokenBody = z
  .object({
    token_name: requiredText("Token name", LIMITS.name),
    expires_in_days: z
      .literal(TOKEN_LIFETIMES_DAYS, "Choose how long the token lasts")
      .nullable(),
  })
  .strict();

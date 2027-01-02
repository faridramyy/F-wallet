import { query } from "../../database/db.js";
import { todayIn } from "../../utils/dates.js";
import { createError } from "../../utils/http-error.js";
import { LIMITS } from "../../../../shared/validation.js";
import { fetchAccounts } from "../accounts/accounts.service.js";
import { notify } from "../reminders/reminders.service.js";
import { getPreferences } from "../users/users.service.js";
import { matchAccount, parseAmount } from "./apple-pay.js";
import { createIncomeOrExpense } from "./transactions.service.js";

// The category last used for this merchant, if it is still active.
const categoryForMerchant = async (userId, merchant) => {
  if (!merchant) return null;

  const result = await query(
    `
      SELECT t.category_id
      FROM f_wallet.transactions AS t
      JOIN f_wallet.categories AS c
        ON c.user_id = t.user_id AND c.category_id = t.category_id
      WHERE t.user_id = $1
        AND t.transaction_type = 'expense'
        AND t.status = 'posted'
        AND lower(t.merchant) = lower($2)
        AND c.is_archived = FALSE
      ORDER BY t.transaction_date DESC, t.created_at DESC
      LIMIT 1
    `,
    [userId, merchant],
  );

  return result.rows[0]?.category_id ?? null;
};

// The category the iPhone chose, if it is one that an expense can have.
const activeExpenseCategory = async (userId, categoryId) => {
  if (!categoryId) return null;

  const { rows } = await query(
    `
      SELECT category_id
      FROM f_wallet.categories
      WHERE user_id = $1
        AND category_id = $2
        AND category_type = 'expense'
        AND is_archived = FALSE
    `,
    [userId, categoryId],
  );

  return rows[0]?.category_id ?? null;
};

// POST /api/v1/transactions/apple-pay
// `message` in the response is meant to be shown as the phone notification.
export const createApplePayTransaction = async (req, res) => {
  const {
    amount,
    card,
    account_id: fallbackId,
    category_id,
  } = req.validated.body;
  const merchant = req.validated.body.merchant?.slice(0, LIMITS.merchant);
  const userId = req.user.sub;

  const amountCents = parseAmount(amount);
  if (!amountCents) {
    throw createError(`"${amount}" is not an amount above zero.`, 400);
  }

  const accounts = await fetchAccounts(userId);
  const matched = matchAccount(card, accounts);
  const account =
    matched ?? accounts.find((item) => item.account_id === fallbackId);

  if (!account) {
    const error = createError(
      card
        ? `No account matches the card "${card}". Add its last four digits or its name to an account.`
        : "The card is missing and no account was given.",
      422,
      "account_unmatched",
    );
    error.notifySetting = "notify_unmatched_accounts";
    throw error;
  }

  const { timezone } = await getPreferences(userId);
  const created = await createIncomeOrExpense(req.user, {
    transaction_type: "expense",
    account_id: account.account_id,
    category_id:
      (await categoryForMerchant(userId, merchant)) ??
      (await activeExpenseCategory(userId, category_id)),
    amount_cents: amountCents,
    transaction_date: todayIn(timezone),
    merchant,
  });

  // Saved already, so a failure here must not make the phone try again.
  if (card && !matched) {
    await notify(
      userId,
      "notify_unknown_cards",
      "Unknown card used",
      `"${card.slice(0, 100)}" matches no account, so the payment went to ${account.account_name}. Name an account after the card to fix this.`,
    ).catch((error) =>
      console.error("[apple-pay] Could not save reminder:", error.message),
    );
  }

  res.status(201).json({
    success: true,
    message: `${(amountCents / 100).toFixed(2)}${merchant ? ` at ${merchant}` : ""} added to ${account.account_name}`,
    data: { transaction: created },
  });
};

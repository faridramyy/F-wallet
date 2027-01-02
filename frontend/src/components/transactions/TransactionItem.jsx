import { Pencil, Smartphone, Trash2, Undo2 } from "lucide-react";
import { cn } from "cn";

import { ActionMenu } from "../ui/action-menu";
import { formatCents, getTransactionTitle } from "../../lib/formatters";
import { getTransactionKind } from "../../lib/transaction-kinds";

// Types the user can edit and delete (adjustments are system-made).
const MODIFIABLE_TYPES = new Set(["income", "expense", "transfer", "refund"]);

function getSubtitle(transaction) {
  if (transaction.transaction_type === "transfer") {
    return `${transaction.account_name ?? "?"} → ${transaction.to_account_name ?? "?"}`;
  }

  // Don't repeat the merchant when it is already the title.
  return (
    [
      transaction.description ? transaction.merchant : null,
      transaction.category_name,
      transaction.account_name,
    ]
      .filter(Boolean)
      .join(" · ") || "Uncategorized"
  );
}

//   onRefund: shown on expenses that are not fully refunded yet
export function TransactionItem({
  transaction,
  currency,
  onEdit,
  onDelete,
  onRefund,
}) {
  const type = transaction.transaction_type;
  const { icon: Icon, sign, text, badge } = getTransactionKind(type);

  // A transfer between two currencies shows both amounts, each in its own.
  const isConverted =
    type === "transfer" &&
    transaction.account_currency !== transaction.to_account_currency;

  const refundedCents = Number(transaction.refunded_cents ?? 0);
  const canRefund =
    onRefund && type === "expense" && refundedCents < transaction.amount_cents;
  const canModify = MODIFIABLE_TYPES.has(type) && (onEdit || onDelete);

  const actions = [
    canRefund && {
      icon: Undo2,
      label: "Refund",
      onClick: () => onRefund(transaction),
    },
    canModify &&
      onEdit && {
        icon: Pencil,
        label: "Edit",
        onClick: () => onEdit(transaction),
      },
    canModify &&
      onDelete && {
        icon: Trash2,
        label: "Delete",
        destructive: true,
        onClick: () => onDelete(transaction),
      },
  ].filter(Boolean);

  return (
    <div className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/30 sm:gap-4">
      <div
        className={cn(
          "flex size-10 shrink-0 items-center justify-center rounded-full",
          badge,
        )}
      >
        <Icon size={18} strokeWidth={1.8} />
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <p className="truncate text-sm font-semibold">
            {getTransactionTitle(transaction)}
          </p>
          {/* Everything added with an API token. Only the icon on a phone, to
              leave room for the name. */}
          {transaction.source === "iphone_shortcut" && (
            <span className="flex shrink-0 items-center gap-1 rounded-full bg-muted p-1 text-2xs text-muted-foreground sm:px-2 sm:py-0.5">
              <Smartphone size={11} />
              <span className="sr-only sm:not-sr-only">Shortcut</span>
            </span>
          )}
        </div>
        <p className="mt-1 truncate text-xs text-muted-foreground">
          {getSubtitle(transaction)}
        </p>
      </div>

      <div className="shrink-0 text-right">
        <p className={cn("text-sm font-semibold tabular-nums", text)}>
          {sign}
          {formatCents(
            transaction.amount_cents,
            isConverted ? transaction.account_currency : currency,
          )}
        </p>
        {isConverted && (
          <p className="mt-0.5 text-2xs text-muted-foreground">
            {formatCents(
              transaction.to_amount_cents,
              transaction.to_account_currency,
            )}{" "}
            arrived
          </p>
        )}
        {refundedCents > 0 && (
          <p className="mt-0.5 text-2xs text-muted-foreground">
            {formatCents(refundedCents, currency)} refunded
          </p>
        )}
      </div>

      <ActionMenu label="Transaction actions" items={actions} />
    </div>
  );
}

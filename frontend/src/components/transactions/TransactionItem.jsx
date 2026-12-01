import { Menu } from "@base-ui/react/menu";
import { MoreHorizontal, Pencil, Trash2, Undo2 } from "lucide-react";
import { cn } from "cn";

import { buttonVariants } from "../ui/button";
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

function MenuItem({ icon: Icon, destructive = false, onClick, children }) {
  return (
    <Menu.Item
      onClick={onClick}
      className={cn(
        "flex cursor-default items-center gap-2 rounded-md px-2 py-2 text-sm outline-none select-none data-highlighted:bg-accent data-highlighted:text-accent-foreground pointer-coarse:py-2.5",
        destructive &&
          "text-destructive data-highlighted:bg-destructive/10 data-highlighted:text-destructive",
      )}
    >
      <Icon className="size-4" aria-hidden="true" />
      {children}
    </Menu.Item>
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

  const refundedCents = Number(transaction.refunded_cents ?? 0);
  const canRefund =
    onRefund && type === "expense" && refundedCents < transaction.amount_cents;
  const canModify = MODIFIABLE_TYPES.has(type) && (onEdit || onDelete);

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
        <p className="truncate text-sm font-semibold">
          {getTransactionTitle(transaction)}
        </p>
        <p className="mt-1 truncate text-xs text-muted-foreground">
          {getSubtitle(transaction)}
        </p>
      </div>

      <div className="shrink-0 text-right">
        <p className={cn("text-sm font-semibold tabular-nums", text)}>
          {sign}
          {formatCents(transaction.amount_cents, currency)}
        </p>
        {refundedCents > 0 && (
          <p className="mt-0.5 text-2xs text-muted-foreground">
            {formatCents(refundedCents, currency)} refunded
          </p>
        )}
      </div>

      {(canModify || canRefund) && (
        <Menu.Root>
          <Menu.Trigger
            aria-label="Transaction actions"
            title="Transaction actions"
            className={cn(
              buttonVariants({ variant: "ghost", size: "icon-sm" }),
              "shrink-0 text-muted-foreground",
            )}
          >
            <MoreHorizontal />
          </Menu.Trigger>

          <Menu.Portal>
            <Menu.Positioner
              className="z-50 outline-none"
              sideOffset={4}
              align="end"
            >
              <Menu.Popup className="min-w-40 rounded-lg bg-popover p-1 text-popover-foreground shadow-md ring-1 ring-foreground/10 outline-none data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95">
                {canRefund && (
                  <MenuItem icon={Undo2} onClick={() => onRefund(transaction)}>
                    Refund
                  </MenuItem>
                )}
                {canModify && onEdit && (
                  <MenuItem icon={Pencil} onClick={() => onEdit(transaction)}>
                    Edit
                  </MenuItem>
                )}
                {canModify && onDelete && (
                  <MenuItem
                    icon={Trash2}
                    destructive
                    onClick={() => onDelete(transaction)}
                  >
                    Delete
                  </MenuItem>
                )}
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      )}
    </div>
  );
}

import { Archive, GripVertical, Pencil } from "lucide-react";
import { Link } from "react-router-dom";
import { cn } from "cn";

import { BudgetMeter } from "./BudgetMeter";
import { ActionMenu } from "../ui/action-menu";
import { IconButton } from "../ui/icon-button";
import { getMonthContext } from "../../lib/analytics";
import { formatCents } from "../../lib/formatters";

// "$20.00 left", "Fully used" or "$5.00 over".
function LimitStatus({ spentCents, limitCents, currency }) {
  const leftCents = limitCents - spentCents;

  return (
    <span
      className={cn(
        "shrink-0 text-xs tabular-nums",
        leftCents < 0
          ? "font-medium text-destructive"
          : "text-muted-foreground",
      )}
    >
      {leftCents === 0
        ? "Fully used"
        : `${formatCents(Math.abs(leftCents), currency)} ${leftCents < 0 ? "over" : "left"}`}
    </span>
  );
}

// One category inside a CategoryBlock: a parent as the block's heading, a
// sub-category as a compact row under it.
//   budget: this period's { spentCents, limitCents }. Expense categories show
//           the amount spent, plus the limit and a meter when limitCents > 0
export function CategoryCard({
  category,
  accountName,
  budget,
  currency,
  onEdit,
  onArchive,
  dragHandleProps,
  dragHandleRef,
  isDragging = false,
  isChild = false,
}) {
  const name = category.category_name;
  const showsSpending = category.category_type === "expense" && budget;
  const hasLimit = showsSpending && budget.limitCents > 0;
  const details = [accountName, category.notes].filter(Boolean).join(" · ");

  return (
    <div
      className={cn(
        "relative flex items-start gap-2 px-3 text-card-foreground transition-colors hover:bg-muted/40 sm:px-4",
        isChild ? "py-2.5" : "py-4",
        isDragging && "opacity-50",
      )}
    >
      <IconButton
        ref={dragHandleRef}
        {...dragHandleProps}
        icon={GripVertical}
        label={`Reorder ${name}`}
        className="relative z-10 -ml-1 cursor-grab touch-none text-muted-foreground/60 active:cursor-grabbing"
      />

      <div className="min-w-0 flex-1 pt-1">
        <div className="flex items-baseline justify-between gap-3">
          {/* The link covers the whole card, under the buttons. */}
          <Link
            to={`/transactions?category=${category.category_id}&month=${getMonthContext().current.key}`}
            title={`Show this month's ${name} transactions`}
            className={cn(
              "truncate outline-none after:absolute after:inset-0 focus-visible:after:ring-3 focus-visible:after:ring-ring/50 focus-visible:after:ring-inset",
              isChild ? "text-sm" : "text-base font-semibold",
            )}
          >
            {name}
          </Link>

          {showsSpending && (
            <p className="shrink-0 text-xs text-muted-foreground tabular-nums">
              <span
                className={cn(
                  "font-semibold text-foreground",
                  isChild ? "text-sm" : "text-base",
                )}
              >
                {formatCents(budget.spentCents, currency)}
              </span>
              {hasLimit
                ? ` of ${formatCents(budget.limitCents, currency)}`
                : " spent"}
            </p>
          )}
        </div>

        {hasLimit && (
          <BudgetMeter
            {...budget}
            label={`${name} budget used`}
            className={isChild ? "mt-2 h-1" : "mt-3 h-2"}
          />
        )}

        {(details || hasLimit) && (
          <div className="mt-1.5 flex items-baseline justify-between gap-3">
            <p className="truncate text-xs text-muted-foreground">{details}</p>
            {hasLimit && <LimitStatus {...budget} currency={currency} />}
          </div>
        )}
      </div>

      <ActionMenu
        label={`${name} actions`}
        className="relative z-10 -mr-1"
        items={[
          { icon: Pencil, label: "Edit", onClick: () => onEdit(category) },
          {
            icon: Archive,
            label: "Archive",
            destructive: true,
            onClick: () => onArchive(category),
          },
        ]}
      />
    </div>
  );
}

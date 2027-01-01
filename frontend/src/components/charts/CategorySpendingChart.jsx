import { SectionCard } from "../common/SectionCard";
import { RankedBars } from "./RankedBars";
import { formatCents } from "../../lib/formatters";

// Where this month's spending went.
//   items: [{ id, name, cents }] largest first
export function CategorySpendingChart({ items, monthLabel, currency }) {
  const total = items.reduce((sum, item) => sum + item.cents, 0);

  return (
    <SectionCard
      title="Spending by category"
      description={`Expenses in ${monthLabel}`}
      contentClassName="space-y-4"
    >
      {items.length === 0 ? (
        <p className="py-10 text-center text-sm text-muted-foreground">
          No expenses recorded in {monthLabel}.
        </p>
      ) : (
        <RankedBars items={items} total={total} currency={currency} />
      )}

      {items.length > 0 && (
        <p className="flex justify-between border-t border-border pt-3 text-sm">
          <span className="text-muted-foreground">Total</span>
          <span className="font-semibold tabular-nums">
            {formatCents(total, currency)}
          </span>
        </p>
      )}
    </SectionCard>
  );
}

import { cn } from "cn";

import { BudgetMeter } from "../categories/BudgetMeter";
import { useAppData } from "../providers/useAppData";
import { compareToBudget } from "../../lib/analytics";
import { describeRange } from "../../lib/date-ranges";
import { formatCents } from "../../lib/formatters";

function Note({ children }) {
  return <p className="text-sm text-muted-foreground">{children}</p>;
}

// A name, what was spent of its limit, a bar, and what is left or over.
function BudgetLine({ name, spentCents, limitCents, currency, large }) {
  const left = limitCents - spentCents;

  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
        <span className={cn("truncate font-medium", large && "font-semibold")}>
          {name}
        </span>
        <span
          className={cn(
            "shrink-0 font-medium tabular-nums",
            left < 0 && "text-destructive",
          )}
        >
          {formatCents(Math.abs(left), currency)} {left < 0 ? "over" : "left"}
        </span>
      </div>
      <BudgetMeter
        className={large ? "h-2.5" : "h-2"}
        spentCents={spentCents}
        limitCents={limitCents}
        label={`${name} used`}
      />
      <p className="mt-1.5 text-xs text-muted-foreground tabular-nums">
        {formatCents(spentCents, currency)} of{" "}
        {formatCents(limitCents, currency)}
      </p>
    </div>
  );
}

// A month's spending against the budget it had.
export function ReportBudget({ year, month }) {
  const {
    budgets,
    transactions,
    hasMoreTransactions,
    categories,
    archivedCategories,
    currency,
  } = useAppData();
  const { budget, from, to, rows, spentCents, limitCents, otherCents } =
    compareToBudget(
      budgets,
      transactions,
      [...categories, ...archivedCategories],
      year,
      month,
    );

  // Only recent transactions are loaded at the start.
  const isLoaded =
    !hasMoreTransactions || transactions.at(-1)?.transaction_date < from;

  return (
    <section>
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h3 className="text-sm font-semibold">Compared to the budget</h3>
        {budget && (
          <p className="text-xs text-muted-foreground">
            {describeRange({ from, to })}
          </p>
        )}
      </div>

      {rows.length === 0 ? (
        <Note>No budget for this month.</Note>
      ) : !isLoaded ? (
        <Note>
          These transactions are not loaded yet. Press &quot;Load more&quot; in
          History until you reach this month, then open the report again.
        </Note>
      ) : (
        <div className="space-y-5 rounded-xl border border-border p-4 sm:p-5">
          <BudgetLine
            large
            name="Total budget"
            spentCents={spentCents}
            limitCents={limitCents}
            currency={currency}
          />
          <ul className="grid gap-x-8 gap-y-5 border-t border-border pt-5 md:grid-cols-2">
            {rows.map((row) => (
              <li key={row.id} className="min-w-0">
                <BudgetLine {...row} currency={currency} />
              </li>
            ))}
          </ul>
          {otherCents > 0 && (
            <p className="flex justify-between gap-4 border-t border-border pt-4 text-sm">
              <span className="text-muted-foreground">
                Spent outside the budget&apos;s categories
              </span>
              <span className="font-medium tabular-nums">
                {formatCents(otherCents, currency)}
              </span>
            </p>
          )}
        </div>
      )}
    </section>
  );
}

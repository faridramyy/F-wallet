import { fromDateKey, todayKey } from "../../lib/date-keys";
import { cn } from "cn";

import { BudgetMeter } from "./BudgetMeter";
import { useAppData } from "../providers/useAppData";
import { describeRange } from "../../lib/date-ranges";
import { formatCents } from "../../lib/formatters";
import { plural } from "../../lib/text";
import {
  getMonthBudget,
  getMonthContext,
  inDateRange,
  summarize,
} from "../../lib/analytics";

const DAY_MS = 86_400_000;

function Fact({ label, value, note, className }) {
  return (
    <div className="bg-card p-4 sm:px-6">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd
        className={cn("mt-1 text-base font-semibold tabular-nums", className)}
      >
        {value}
      </dd>
      {note && <dd className="text-xs text-muted-foreground">{note}</dd>}
    </div>
  );
}

// The current budget at a glance (this month without one): what is left or
// how far over it is, then what was planned, spent and earned.
export function BudgetSummary() {
  const { budgets, transactions, currency } = useAppData();
  const money = (cents) => formatCents(cents, currency);

  const { current } = getMonthContext();
  const { budget, totalCents, from, to } = getMonthBudget(
    budgets,
    current.year,
    current.month,
  );
  const { income, expense } = summarize(inDateRange(transactions, from, to));
  const leftCents = totalCents - expense;
  const isOver = leftCents < 0;
  const hasLimit = totalCents > 0;

  // Counting today. Rounded, since a day is 23 or 25 hours at a clock change.
  const daysLeft =
    Math.round((fromDateKey(to) - fromDateKey(todayKey())) / DAY_MS) + 1;

  return (
    <section
      aria-label="Current budget"
      className="overflow-hidden rounded-xl border border-border bg-card text-card-foreground"
    >
      <div className="p-4 sm:p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <p className="text-sm text-muted-foreground">
            {!hasLimit ? "Spent" : isOver ? "Over budget by" : "Left to spend"}
          </p>
          <p className="text-xs text-muted-foreground">
            {describeRange({ from, to })} · {plural(daysLeft, "day")} left
          </p>
        </div>

        <p
          className={cn(
            "mt-1 text-3xl font-semibold tracking-tight tabular-nums sm:text-4xl",
            hasLimit && isOver && "text-destructive",
          )}
        >
          {money(hasLimit ? Math.abs(leftCents) : expense)}
        </p>

        {hasLimit && (
          <BudgetMeter
            className="mt-4 h-2"
            spentCents={expense}
            limitCents={totalCents}
            label="Budget used"
          />
        )}
      </div>

      <dl className="grid grid-cols-1 gap-px border-t border-border bg-border sm:grid-cols-3">
        <Fact
          label="Total budget"
          value={hasLimit ? money(totalCents) : "—"}
          note={budget ? null : "No budget for today"}
        />
        <Fact
          label="Spent"
          value={money(expense)}
          note={
            hasLimit
              ? `${Math.round((expense / totalCents) * 100)}% of the budget`
              : null
          }
        />
        <Fact
          label="Income received"
          value={money(income)}
          className="text-income"
        />
      </dl>
    </section>
  );
}

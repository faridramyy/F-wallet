import { PiggyBank, Target, TrendingDown, TrendingUp } from "lucide-react";

import { StatCard, StatGrid } from "../ui/stat-card";
import { useAppData } from "../providers/useAppData";
import { describeRange } from "../../lib/date-ranges";
import { formatCents } from "../../lib/formatters";
import {
  getMonthBudget,
  getMonthContext,
  inDateRange,
  summarize,
} from "../../lib/analytics";

// The current budget at a glance (this month without one): what was planned, spent, left and earned.
export function BudgetOverviewCards() {
  const { budgets, transactions, currency } = useAppData();
  const money = (cents) => formatCents(cents, currency);

  const { current } = getMonthContext();
  const { budget, totalCents, from, to } = getMonthBudget(
    budgets,
    current.year,
    current.month,
  );
  const periodLabel = describeRange({ from, to });
  const { income, expense } = summarize(inDateRange(transactions, from, to));
  const leftCents = Math.max(totalCents - expense, 0);

  return (
    <StatGrid>
      <StatCard
        icon={Target}
        label="Total budget"
        value={money(totalCents)}
        description={
          budget ? "Across expense categories" : "No budget for today"
        }
      />
      <StatCard
        icon={TrendingDown}
        tone="expense"
        label="Spent"
        value={money(expense)}
        description={periodLabel}
      />
      <StatCard
        icon={PiggyBank}
        tone={leftCents > 0 ? "income" : "warning"}
        label="Left to spend"
        value={money(leftCents)}
        description={periodLabel}
      />
      <StatCard
        icon={TrendingUp}
        tone="income"
        label="Income received"
        value={money(income)}
        description={periodLabel}
      />
    </StatGrid>
  );
}

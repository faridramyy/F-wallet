import { SectionCard } from "../common/SectionCard";
import { useAppData } from "../providers/useAppData";
import { getAccountBalance, nextDayOfMonth } from "../../lib/accounts";
import {
  formatCents,
  formatDateKey,
  getTransactionTitle,
} from "../../lib/formatters";

// What is coming: scheduled recurring transactions and card payments owed.
export function UpcomingCard() {
  const { accounts, recurring, currency } = useAppData();

  const cards = accounts
    .filter((a) => a.payment_due_day && getAccountBalance(a).owedCents > 0)
    .map((a) => ({
      id: a.account_id,
      date: nextDayOfMonth(a.payment_due_day),
      title: `${a.account_name} payment`,
      amount: formatCents(getAccountBalance(a).owedCents, a.currency),
    }));

  const items = [
    ...cards,
    ...recurring.upcoming.map((t) => ({
      id: t.transaction_id,
      date: t.transaction_date,
      title: getTransactionTitle(t),
      amount: formatCents(t.amount_cents, currency),
    })),
  ]
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 6);

  if (items.length === 0) return null;

  return (
    <SectionCard
      title="Coming up"
      description="Recurring transactions and card payments"
    >
      <ul className="divide-y divide-border">
        {items.map((item) => (
          <li key={item.id} className="flex items-center gap-4 py-2.5 text-sm">
            <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
              {formatDateKey(item.date)}
            </span>
            <span className="min-w-0 flex-1 truncate font-medium">
              {item.title}
            </span>
            <span className="tabular-nums">{item.amount}</span>
          </li>
        ))}
      </ul>
    </SectionCard>
  );
}

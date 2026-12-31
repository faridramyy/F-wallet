import {
  fromDateKey,
  monthKey,
  toDateKey,
  todayKey,
} from "../../lib/date-keys";
import { useState } from "react";
import { Repeat } from "lucide-react";
import { cn } from "cn";

import { SectionCard } from "../common/SectionCard";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "../ui/dialog";
import { TransactionItem } from "../transactions/TransactionItem";
import { TransactionList } from "../transactions/TransactionList";
import { useAppData } from "../providers/useAppData";
import { monthGrid } from "../../lib/date-ranges";
import {
  formatCents,
  formatFullDay,
  formatMonthYear,
  getTransactionTitle,
} from "../../lib/formatters";
import { plural } from "../../lib/text";
import { getTransactionKind } from "../../lib/transaction-kinds";
import { daysInMonth, summarize } from "../../lib/analytics";
import { plannedTransactions } from "../../lib/recurring";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const ENTRIES_PER_DAY = 3; // shown in a cell before "+N more"

// The month's transactions keyed by "YYYY-MM-DD" (newest first per day,
// as the list is already sorted).
function groupByDay(transactions, key) {
  const days = new Map();

  for (const t of transactions) {
    if (!t.transaction_date?.startsWith(key)) continue;
    if (!days.has(t.transaction_date)) days.set(t.transaction_date, []);
    days.get(t.transaction_date).push(t);
  }

  return days;
}

// "1 transaction", "3 transactions", "2 recurring coming up".
const describeCounts = (entries, planned) =>
  [
    (entries.length > 0 || planned.length === 0) &&
      plural(entries.length, "transaction"),
    planned.length > 0 && `${planned.length} recurring coming up`,
  ]
    .filter(Boolean)
    .join(", ");

// One transaction inside a day cell: colored dot, title, amount. Recurring
// ones have a repeat icon in place of the dot, and are faded until they happen.
function Entry({ transaction, currency, isPlanned }) {
  const { dot, text, sign } = getTransactionKind(transaction.transaction_type);

  return (
    <li
      className={cn(
        "flex items-center gap-1 text-2xs leading-tight",
        isPlanned && "opacity-60",
      )}
    >
      {isPlanned || transaction.recurring_rule_id ? (
        <Repeat aria-hidden="true" className={cn("size-2.5 shrink-0", text)} />
      ) : (
        <span
          aria-hidden="true"
          className={cn("size-1.5 shrink-0 rounded-full", dot)}
        />
      )}
      <span className="min-w-0 flex-1 truncate">
        {getTransactionTitle(transaction)}
      </span>
      <span className={cn("shrink-0 tabular-nums", text)}>
        {sign}
        {formatCents(transaction.amount_cents, currency)}
      </span>
    </li>
  );
}

// A month calendar, like Google or Apple Calendar, with each day's
// transactions and the recurring ones still to come. Clicking a day opens its
// details in a dialog.
export function TransactionCalendar({ year, month }) {
  const { transactions, recurring, accounts, categories, currency } =
    useAppData();
  const key = monthKey(year, month);
  const today = todayKey();

  const days = groupByDay(transactions, key);
  const plannedDays = groupByDay(
    plannedTransactions({
      recurring,
      accounts,
      categories,
      to: `${key}-${daysInMonth(year, month)}`,
    }),
    key,
  );
  // The day whose details are open in the dialog ("YYYY-MM-DD"), if any.
  const [selected, setSelected] = useState(null);

  // Only as many weeks as the month needs (4 to 6).
  const first = new Date(year, month - 1, 1);
  const weeks = Math.ceil(
    (first.getDay() + new Date(year, month, 0).getDate()) / 7,
  );
  const cells = monthGrid(year, month).slice(0, weeks * 7);

  const selectedTransactions = (selected && days.get(selected)) || [];
  const selectedPlanned = (selected && plannedDays.get(selected)) || [];
  const selectedTotals = summarize(selectedTransactions);

  return (
    <SectionCard
      title="Calendar"
      description={`Every day's transactions in ${formatMonthYear(year, month)}, and recurring ones coming up`}
    >
      <div className="grid grid-cols-7 text-center text-2xs font-medium text-muted-foreground">
        {WEEKDAYS.map((day) => (
          <span key={day} className="pb-2">
            {day}
          </span>
        ))}
      </div>

      <div className="grid grid-cols-7 overflow-hidden rounded-lg border border-border bg-border gap-px">
        {cells.map((date) => {
          const dateKey = toDateKey(date);
          const inMonth = dateKey.startsWith(key);
          const entries = (inMonth && days.get(dateKey)) || [];
          const planned = (inMonth && plannedDays.get(dateKey)) || [];
          const all = [...entries, ...planned];
          const extra = all.length - ENTRIES_PER_DAY;
          const isSelected = dateKey === selected;

          return (
            <button
              key={dateKey}
              type="button"
              disabled={!inMonth}
              aria-haspopup="dialog"
              aria-label={`${formatFullDay(date)}: ${describeCounts(entries, planned)}`}
              onClick={() => setSelected(dateKey)}
              className={cn(
                "flex min-h-14 min-w-0 flex-col gap-1 bg-card p-1 text-left transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset md:min-h-24 md:p-1.5",
                inMonth ? "hover:bg-muted/50" : "bg-muted/30",
                isSelected && "bg-accent hover:bg-accent",
              )}
            >
              <span
                className={cn(
                  "flex size-6 items-center justify-center rounded-full text-xs tabular-nums",
                  !inMonth && "text-muted-foreground/40",
                  dateKey === today &&
                    "bg-primary font-semibold text-primary-foreground",
                )}
              >
                {date.getDate()}
              </span>

              {all.length > 0 && (
                <>
                  {/* Phones: one dot per transaction. */}
                  <span className="flex flex-wrap gap-0.5 px-0.5 md:hidden">
                    {all.slice(0, 6).map((t) => (
                      <span
                        key={t.transaction_id}
                        aria-hidden="true"
                        className={cn(
                          "size-1.5 rounded-full",
                          getTransactionKind(t.transaction_type).dot,
                          planned.includes(t) && "opacity-50",
                        )}
                      />
                    ))}
                  </span>

                  {/* Wider screens: the first few, then "+N more". */}
                  <ul className="hidden w-full space-y-0.5 md:block">
                    {all.slice(0, ENTRIES_PER_DAY).map((t) => (
                      <Entry
                        key={t.transaction_id}
                        transaction={t}
                        currency={currency}
                        isPlanned={planned.includes(t)}
                      />
                    ))}
                    {extra > 0 && (
                      <li className="text-2xs text-muted-foreground">
                        +{extra} more
                      </li>
                    )}
                  </ul>
                </>
              )}
            </button>
          );
        })}
      </div>

      <Dialog
        open={selected !== null}
        onOpenChange={(open) => !open && setSelected(null)}
      >
        <DialogContent className="flex max-h-[85vh] flex-col gap-4 sm:max-w-lg">
          {selected && (
            <>
              <DialogHeader className="pr-8">
                <DialogTitle className="text-base font-semibold">
                  {formatFullDay(fromDateKey(selected))}
                </DialogTitle>
                <DialogDescription className="tabular-nums">
                  {selectedTransactions.length === 0
                    ? selectedPlanned.length === 0
                      ? "No transactions on this day."
                      : "Nothing added yet on this day."
                    : `${describeCounts(selectedTransactions, [])} · In ${formatCents(selectedTotals.income, currency)} · Out ${formatCents(selectedTotals.expense, currency)}`}
                </DialogDescription>
              </DialogHeader>

              <div className="-mx-1 min-h-0 space-y-4 overflow-y-auto px-1">
                {selectedTransactions.length > 0 && (
                  <TransactionList
                    transactions={selectedTransactions}
                    showDayHeaders={false}
                  />
                )}

                {selectedPlanned.length > 0 && (
                  <section>
                    <h3 className="mb-2 flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                      <Repeat className="size-3.5" aria-hidden="true" />
                      Recurring, added automatically on this day
                    </h3>
                    <div className="divide-y divide-border overflow-hidden rounded-lg border border-dashed border-border">
                      {selectedPlanned.map((t) => (
                        <TransactionItem
                          key={t.transaction_id}
                          transaction={t}
                          currency={currency}
                        />
                      ))}
                    </div>
                  </section>
                )}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </SectionCard>
  );
}

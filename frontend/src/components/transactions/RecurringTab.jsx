import { useState } from "react";
import {
  Pause,
  Pencil,
  Play,
  Plus,
  Repeat,
  SkipForward,
  Trash2,
} from "lucide-react";
import { cn } from "cn";

import { SectionCard } from "../common/SectionCard";
import { Button } from "../ui/button";
import { EmptyState } from "../ui/empty-state";
import { IconButton } from "../ui/icon-button";
import { useAppData } from "../providers/useAppData";
import { useAction } from "../../hooks/useAction";
import { RecurringDialog } from "./RecurringDialog";
import { askDeleteForever } from "../../lib/dialogs";
import {
  formatCents,
  formatDateKey,
  getTransactionTitle,
} from "../../lib/formatters";
import { frequencyLabel } from "../../lib/recurring";
import { getTransactionKind } from "../../lib/transaction-kinds";

function ruleDetails(rule) {
  if (rule.is_finished) return `${frequencyLabel(rule.frequency)} · Finished`;
  if (rule.status === "paused") {
    return `${frequencyLabel(rule.frequency)} · Paused`;
  }
  return `${frequencyLabel(rule.frequency)} since ${formatDateKey(rule.start_date)}`;
}

function Row({ item, details, currency, children }) {
  const { sign, text } = getTransactionKind(item.transaction_type);

  return (
    <li className="flex items-center gap-3 px-4 py-3">
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold">
          {getTransactionTitle(item)}
        </p>
        <p className="mt-0.5 text-xs text-muted-foreground">{details}</p>
      </div>
      <p className={cn("text-sm font-semibold tabular-nums", text)}>
        {sign}
        {formatCents(item.amount_cents, currency)}
      </p>
      <div className="flex shrink-0">{children}</div>
    </li>
  );
}

const LIST =
  "divide-y divide-border overflow-hidden rounded-xl border border-border";

// Transactions that repeat, and the ones they will add in the coming days.
export function RecurringTab() {
  const { recurring, saveRecurring, accounts, categories, settings, currency } =
    useAppData();
  const run = useAction();
  // null = closed, {} = creating, { rule } = editing
  const [dialog, setDialog] = useState(null);
  const { rules, upcoming } = recurring;

  const currencyOf = (accountId) =>
    accounts.find((a) => a.account_id === accountId)?.currency ?? currency;

  const change = (success, ...request) =>
    run(() => saveRecurring(...request), {
      success,
      failure: "Unable to save.",
    });

  const handleDelete = (rule) =>
    run(() => saveRecurring("delete", `/${rule.recurring_rule_id}`), {
      ask: askDeleteForever({
        name: getTransactionTitle(rule),
        consequence:
          "Upcoming transactions are removed. The ones already added stay.",
      }),
      success: "Deleted.",
      failure: "Unable to save.",
    });

  const days = settings.recurring_generation_window_days;

  return (
    <>
      <SectionCard
        title="Recurring transactions"
        description="Rent, salary, subscriptions and anything else that repeats"
        action={
          <Button size="sm" onClick={() => setDialog({})}>
            <Plus />
            New
          </Button>
        }
      >
        {rules.length === 0 ? (
          <EmptyState
            icon={Repeat}
            title="Nothing repeats yet"
            description="Add a payment once and it is recorded on every date."
          />
        ) : (
          <ul className={LIST}>
            {rules.map((rule) => {
              const title = getTransactionTitle({
                ...rule,
                category_name: categories.find(
                  (c) => c.category_id === rule.category_id,
                )?.category_name,
              });
              const isPaused = rule.status === "paused";

              return (
                <Row
                  key={rule.recurring_rule_id}
                  item={{ ...rule, description: title }}
                  details={ruleDetails(rule)}
                  currency={currencyOf(rule.account_id)}
                >
                  {!rule.is_finished && (
                    <IconButton
                      icon={isPaused ? Play : Pause}
                      label={`${isPaused ? "Resume" : "Pause"} ${title}`}
                      onClick={() =>
                        change(
                          isPaused ? "Resumed." : "Paused.",
                          "patch",
                          `/${rule.recurring_rule_id}/status`,
                          { status: isPaused ? "active" : "paused" },
                        )
                      }
                    />
                  )}
                  <IconButton
                    icon={Pencil}
                    label={`Edit ${title}`}
                    onClick={() => setDialog({ rule })}
                  />
                  <IconButton
                    icon={Trash2}
                    tone="destructive"
                    label={`Delete ${title}`}
                    onClick={() => handleDelete(rule)}
                  />
                </Row>
              );
            })}
          </ul>
        )}
      </SectionCard>

      <SectionCard
        title="Upcoming"
        description={`Added automatically in the next ${days} days. Balances change on the date.`}
      >
        {upcoming.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            Nothing coming up.
          </p>
        ) : (
          <ul className={LIST}>
            {upcoming.map((item) => (
              <Row
                key={item.transaction_id}
                item={item}
                details={`${formatDateKey(item.transaction_date)} · ${item.account_name}`}
                currency={currency}
              >
                <IconButton
                  icon={SkipForward}
                  label={`Skip ${getTransactionTitle(item)} on ${formatDateKey(item.transaction_date)}`}
                  onClick={() =>
                    change(
                      "Skipped.",
                      "delete",
                      `/upcoming/${item.transaction_id}`,
                    )
                  }
                />
              </Row>
            ))}
          </ul>
        )}
      </SectionCard>

      {dialog && (
        <RecurringDialog
          rule={dialog.rule ?? null}
          onClose={() => setDialog(null)}
          onSave={(body) =>
            dialog.rule
              ? saveRecurring("put", `/${dialog.rule.recurring_rule_id}`, body)
              : saveRecurring("post", "", body)
          }
        />
      )}
    </>
  );
}

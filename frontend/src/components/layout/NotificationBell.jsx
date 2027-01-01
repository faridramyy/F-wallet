import { useState } from "react";
import { Popover } from "@base-ui/react/popover";
import { Bell, TriangleAlert, X } from "lucide-react";
import { cn } from "cn";

import { Button, buttonVariants } from "../ui/button";
import { IconButton } from "../ui/icon-button";
import { useAppData } from "../providers/useAppData";
import { useNotifications } from "../providers/useNotifications";
import { budgetAlerts } from "../../lib/analytics";
import {
  formatCents,
  formatDateKey,
  formatPercent,
} from "../../lib/formatters";
import {
  getDismissedAlerts,
  saveDismissedAlerts,
} from "../../lib/dismissed-alerts";
import { hideAmountsIn } from "../../lib/privacy";

function NotificationRow({
  icon: Icon,
  iconClassName,
  title,
  description,
  date,
  onDismiss,
}) {
  return (
    <li className="flex items-start gap-3 py-3.5 pr-2 pl-4">
      <span
        className={cn(
          "flex size-9 shrink-0 items-center justify-center rounded-lg",
          iconClassName,
        )}
      >
        <Icon size={18} aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium wrap-break-word">{title}</p>
        {description && (
          <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>
        )}
        {date && <p className="mt-1 text-xs text-muted-foreground">{date}</p>}
      </div>
      <IconButton icon={X} label={`Dismiss ${title}`} onClick={onDismiss} />
    </li>
  );
}

// Reminders saved by the server, plus budget alerts, which are worked out
// here and go away when dismissed or when spending is back under the limit.
export function NotificationBell() {
  const {
    settings,
    budgets,
    transactions,
    currency,
    reminders,
    dismissReminder,
  } = useAppData();
  const { toast } = useNotifications();
  const [dismissedAlerts, setDismissedAlerts] = useState(getDismissedAlerts);

  const alerts = settings.notify_budget_thresholds
    ? budgetAlerts(budgets, transactions).filter(
        (alert) => !dismissedAlerts.includes(alert.id),
      )
    : [];
  const count = alerts.length + reminders.length;

  async function handleDismiss(reminderId) {
    try {
      await dismissReminder(reminderId);
    } catch (err) {
      toast.error(err.message || "Unable to dismiss.");
    }
  }

  function dismissAlerts(dismissed) {
    const ids = [...dismissedAlerts, ...dismissed.map((alert) => alert.id)];
    setDismissedAlerts(ids);
    saveDismissedAlerts(ids);
  }

  function handleClearAll() {
    dismissAlerts(alerts);
    if (reminders.length > 0) handleDismiss();
  }

  return (
    <Popover.Root>
      <Popover.Trigger
        aria-label={count > 0 ? `Notifications, ${count} new` : "Notifications"}
        className={cn(
          buttonVariants({ variant: "outline", size: "icon" }),
          "relative size-10",
        )}
      >
        <Bell />
        {count > 0 && (
          <span className="absolute -top-1.5 -right-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-destructive px-1 text-2xs font-semibold text-white tabular-nums">
            {count > 9 ? "9+" : count}
          </span>
        )}
      </Popover.Trigger>

      <Popover.Portal>
        <Popover.Positioner
          className="z-50 outline-none"
          sideOffset={6}
          align="end"
          collisionPadding={16}
        >
          <Popover.Popup className="w-96 max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl bg-popover text-popover-foreground shadow-lg ring-1 ring-foreground/10 outline-none data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95">
            <div className="flex min-h-12 items-center justify-between gap-2 border-b border-border py-2 pr-2 pl-4">
              <Popover.Title className="text-sm font-semibold">
                Notifications
              </Popover.Title>
              {count > 0 && (
                <Button variant="ghost" size="sm" onClick={handleClearAll}>
                  Clear all
                </Button>
              )}
            </div>

            {count === 0 ? (
              <p className="px-4 py-8 text-center text-sm text-muted-foreground">
                Nothing new.
              </p>
            ) : (
              <ul className="max-h-[min(24rem,60dvh)] divide-y divide-border overflow-y-auto">
                {alerts.map((alert) => (
                  <NotificationRow
                    key={alert.id}
                    icon={TriangleAlert}
                    iconClassName={
                      alert.spentCents > alert.limitCents
                        ? "bg-expense/10 text-expense"
                        : "bg-warning/10 text-warning"
                    }
                    title={`${alert.name}: ${formatPercent(alert.spentCents / alert.limitCents)} of budget used`}
                    description={`${formatCents(alert.spentCents, currency)} of ${formatCents(alert.limitCents, currency)}`}
                    onDismiss={() => dismissAlerts([alert])}
                  />
                ))}

                {reminders.map((reminder) => (
                  <NotificationRow
                    key={reminder.reminder_id}
                    icon={Bell}
                    iconClassName="bg-muted text-muted-foreground"
                    title={reminder.title}
                    description={hideAmountsIn(reminder.description)}
                    date={formatDateKey(reminder.due_date)}
                    onDismiss={() => handleDismiss(reminder.reminder_id)}
                  />
                ))}
              </ul>
            )}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}

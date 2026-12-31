import { Popover } from "@base-ui/react/popover";
import { Bell, X } from "lucide-react";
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
import { hideAmountsIn } from "../../lib/privacy";

// Reminders saved by the server, plus budget alerts, which are worked out
// here and stay until spending is back under the limit.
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

  const alerts = settings.notify_budget_thresholds
    ? budgetAlerts(budgets, transactions)
    : [];
  const count = alerts.length + reminders.length;

  async function handleDismiss(reminderId) {
    try {
      await dismissReminder(reminderId);
    } catch (err) {
      toast.error(err.message || "Unable to dismiss.");
    }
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
        >
          <Popover.Popup className="w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-lg bg-popover text-popover-foreground shadow-md ring-1 ring-foreground/10 outline-none data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95">
            <div className="flex min-h-12 items-center justify-between gap-2 border-b border-border py-2 pr-2 pl-4">
              <Popover.Title className="text-sm font-semibold">
                Notifications
              </Popover.Title>
              {reminders.length > 0 && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => handleDismiss()}
                >
                  Clear all
                </Button>
              )}
            </div>

            {count === 0 ? (
              <p className="px-4 py-8 text-center text-sm text-muted-foreground">
                Nothing new.
              </p>
            ) : (
              <ul className="max-h-96 divide-y divide-border overflow-y-auto">
                {alerts.map((alert) => (
                  <li key={alert.id} className="px-4 py-3">
                    <p className="text-sm font-medium">
                      {alert.name}:{" "}
                      {formatPercent(alert.spentCents / alert.limitCents)} of
                      budget used
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {formatCents(alert.spentCents, currency)} of{" "}
                      {formatCents(alert.limitCents, currency)}
                    </p>
                  </li>
                ))}

                {reminders.map((reminder) => (
                  <li
                    key={reminder.reminder_id}
                    className="flex items-start gap-2 py-3 pr-2 pl-4"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium">{reminder.title}</p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {hideAmountsIn(reminder.description)}
                      </p>
                      <p className="mt-1 text-2xs text-muted-foreground">
                        {formatDateKey(reminder.due_date)}
                      </p>
                    </div>
                    <IconButton
                      icon={X}
                      label={`Dismiss ${reminder.title}`}
                      onClick={() => handleDismiss(reminder.reminder_id)}
                    />
                  </li>
                ))}
              </ul>
            )}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}

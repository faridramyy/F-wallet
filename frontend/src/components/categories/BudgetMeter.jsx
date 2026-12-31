import { cn } from "cn";

// Spending against a limit: green, then amber from 80%. Once it is over, the
// bright red part is what went over and the pale part is the limit.
export function BudgetMeter({ spentCents, limitCents, label, className }) {
  // Refunds from an earlier period can make spending negative.
  const percent = Math.max(0, (spentCents / limitCents) * 100);

  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={Math.min(Math.round(percent), 100)}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuetext={`${Math.round(percent)}% used`}
      className={cn(
        "flex h-1.5 w-full gap-px overflow-hidden rounded-full bg-muted",
        className,
      )}
    >
      <div
        className={cn(
          "h-full transition-all duration-300",
          percent > 100
            ? "bg-destructive/40"
            : percent >= 80
              ? "bg-warning"
              : "bg-income",
        )}
        style={{ width: `${percent > 100 ? 10_000 / percent : percent}%` }}
      />
      {percent > 100 && <div className="h-full flex-1 bg-destructive" />}
    </div>
  );
}

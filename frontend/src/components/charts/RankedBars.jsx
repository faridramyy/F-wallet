import { formatCents, formatPercent } from "../../lib/formatters";

// Ranked bars, one hue, each row labeled with its amount and share (so the
// figures are readable without hover).
//   items: [{ id?, name, cents }] largest first
//   total: the cents that the shares are a part of
export function RankedBars({ items, total, currency }) {
  const largest = items[0]?.cents ?? 0;

  return (
    <ul className="space-y-4">
      {items.map((item, index) => (
        <li key={item.id ?? index}>
          <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
            <span className="truncate font-medium">{item.name}</span>
            <span className="shrink-0 tabular-nums">
              {formatCents(item.cents, currency)}
              <span className="ml-2 text-xs text-muted-foreground">
                {formatPercent(item.cents / total)}
              </span>
            </span>
          </div>

          <div className="h-2 w-full rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-chart-expense"
              style={{ width: `${(item.cents / largest) * 100}%` }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

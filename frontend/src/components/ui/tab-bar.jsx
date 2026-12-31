import { cn } from "cn";

const variants = {
  // Small filled pills, for filters.
  pill: {
    list: "flex flex-wrap gap-2",
    tab: "rounded-lg bg-muted px-3 py-2 text-xs font-medium text-muted-foreground hover:text-foreground aria-selected:bg-primary aria-selected:text-primary-foreground",
  },
  // Equal-width segments on a muted track, for switching a form's mode.
  segmented: {
    list: "grid auto-cols-fr grid-flow-col gap-1 rounded-lg bg-muted p-1",
    tab: "justify-center rounded-md px-2 py-1.5 sm:px-3 text-sm font-medium text-muted-foreground hover:text-foreground aria-selected:bg-background aria-selected:text-foreground aria-selected:shadow-sm",
  },
};

// items: [{ value, label, icon? }]
// variant: "segmented" (default) or "pill"
function TabBar({
  value,
  onValueChange,
  items,
  variant = "segmented",
  className,
  ...props
}) {
  const styles = variants[variant];

  return (
    <div role="tablist" className={cn(styles.list, className)} {...props}>
      {items.map(({ value: itemValue, label, icon: Icon }) => (
        <button
          key={itemValue}
          type="button"
          role="tab"
          aria-selected={value === itemValue}
          onClick={() => onValueChange(itemValue)}
          className={cn(
            "inline-flex items-center gap-2 transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
            styles.tab,
          )}
        >
          {Icon && (
            // Phones: drop icons when 3+ tabs share the row.
            <Icon
              className={cn("size-4", items.length > 2 && "max-sm:hidden")}
            />
          )}
          {label}
        </button>
      ))}
    </div>
  );
}

export { TabBar };

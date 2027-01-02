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

// The bar at the top of a page, in a PageToolbar: "segmented", with the icon
// above the label on phones, like the main menu. Medium screens have no room
// for the icons beside the toolbar's other controls.
variants.page = {
  list: cn(variants.segmented.list, "lg:shrink-0"),
  tab: cn(
    variants.segmented.tab,
    "max-sm:flex-col max-sm:gap-1 max-sm:px-1 max-sm:text-xs xl:min-w-32",
  ),
  icon: "lg:max-xl:hidden",
};

// items: [{ value, label, icon? }]
// variant: "segmented" (default), "pill" or "page"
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
              className={cn(
                "size-4 shrink-0",
                styles.icon ?? (items.length > 2 && "max-sm:hidden"),
              )}
            />
          )}
          <span className="inline-flex items-center gap-2">{label}</span>
        </button>
      ))}
    </div>
  );
}

export { TabBar };

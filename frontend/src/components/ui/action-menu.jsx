import { Menu } from "@base-ui/react/menu";
import { MoreHorizontal } from "lucide-react";
import { cn } from "cn";

import { buttonVariants } from "./button";

// The "…" button and its menu. Nothing is shown without items.
//   items: [{ label, icon, onClick, destructive? }]
function ActionMenu({ label, items, className }) {
  if (items.length === 0) return null;

  return (
    <Menu.Root>
      <Menu.Trigger
        aria-label={label}
        title={label}
        className={cn(
          buttonVariants({ variant: "ghost", size: "icon-sm" }),
          "shrink-0 text-muted-foreground",
          className,
        )}
      >
        <MoreHorizontal />
      </Menu.Trigger>

      <Menu.Portal>
        <Menu.Positioner
          className="z-50 outline-none"
          sideOffset={4}
          align="end"
        >
          <Menu.Popup className="min-w-40 rounded-lg bg-popover p-1 text-popover-foreground shadow-md ring-1 ring-foreground/10 outline-none data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95">
            {items.map(({ label, icon: Icon, onClick, destructive }) => (
              <Menu.Item
                key={label}
                onClick={onClick}
                className={cn(
                  "flex cursor-default items-center gap-2 rounded-md px-2 py-2 text-sm outline-none select-none data-highlighted:bg-accent data-highlighted:text-accent-foreground pointer-coarse:py-2.5",
                  destructive &&
                    "text-destructive data-highlighted:bg-destructive/10 data-highlighted:text-destructive",
                )}
              >
                <Icon className="size-4" aria-hidden="true" />
                {label}
              </Menu.Item>
            ))}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}

export { ActionMenu };

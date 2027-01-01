import { NavLink } from "react-router-dom";
import { cn } from "cn";

import { navigation } from "../../lib/navigation";

export function MobileNavigation() {
  return (
    <nav
      aria-label="Mobile navigation"
      className="fixed inset-x-0 bottom-0 z-50 border-t border-border bg-card/95 pb-[env(safe-area-inset-bottom)] text-card-foreground backdrop-blur-xl md:hidden"
    >
      <div className="mx-auto flex max-w-lg items-center justify-between px-1 py-1.5">
        {navigation.map(({ path, label, mobileLabel, icon: Icon }) => (
          <NavLink
            key={path}
            to={path}
            aria-label={label}
            className={({ isActive }) =>
              cn(
                "flex min-w-0 flex-1 flex-col items-center justify-center gap-1.5 rounded-lg py-2.5 transition-colors",
                isActive
                  ? "bg-accent text-accent-foreground"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )
            }
          >
            {({ isActive }) => (
              <>
                <Icon size={26} strokeWidth={isActive ? 2.3 : 1.8} />
                <span className="text-[0.6875rem] leading-none font-semibold">
                  {mobileLabel}
                </span>
              </>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}

import { NavLink, matchPath, useLocation } from "react-router-dom";
import { cn } from "cn";

import { navigation } from "../../lib/navigation";

export function MobileNavigation() {
  const { pathname } = useLocation();
  const activeIndex = navigation.findIndex(({ path }) =>
    matchPath(path, pathname),
  );

  return (
    <nav
      aria-label="Mobile navigation"
      className="fixed inset-x-2.5 bottom-[max(0.75rem,calc(env(safe-area-inset-bottom)-0.625rem))] z-50 mx-auto max-w-md rounded-xl border border-foreground/10 bg-card/70 p-1 text-card-foreground shadow-xl backdrop-blur-xl backdrop-saturate-150 md:hidden"
    >
      <div className="relative flex items-center">
        {/* One highlight that slides, which works because all links are equally
            wide. */}
        {activeIndex >= 0 && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 rounded-lg bg-foreground/10 transition-transform duration-300 ease-out motion-reduce:transition-none"
            style={{
              width: `${100 / navigation.length}%`,
              transform: `translateX(${activeIndex * 100}%)`,
            }}
          />
        )}
        {navigation.map(({ path, label, mobileLabel, icon: Icon }) => (
          <NavLink
            key={path}
            to={path}
            aria-label={label}
            className={({ isActive }) =>
              cn(
                "flex min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-lg py-2 transition-colors duration-300",
                isActive
                  ? "text-foreground"
                  : "text-muted-foreground hover:text-foreground",
              )
            }
          >
            {({ isActive }) => (
              <>
                <Icon size={26} strokeWidth={isActive ? 2.3 : 1.8} />
                <span className="text-[0.6875rem] leading-none font-semibold tracking-tight">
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

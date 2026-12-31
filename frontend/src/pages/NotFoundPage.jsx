import { Link } from "react-router-dom";

import { buttonVariants } from "../components/ui/button";

// Shown for an address the app does not have, without the menu and header.
export function NotFoundPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-6 text-center text-foreground">
      <div>
        <p className="text-6xl font-bold tracking-tight text-muted-foreground tabular-nums">
          404
        </p>
        <h1 className="mt-4 text-2xl font-bold tracking-tight">
          Page not found
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          This address doesn't exist. Check the link, or go back to the
          dashboard.
        </p>
        <Link
          to="/dashboard"
          className={buttonVariants({ size: "lg", className: "mt-6" })}
        >
          Go to dashboard
        </Link>
      </div>
    </main>
  );
}

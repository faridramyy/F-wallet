// Shown in a form that can't be saved until there are enough accounts.
export function NeedsAccountNote({
  children = "You need an account first. Create one on the Accounts page.",
}) {
  return (
    <p className="rounded-lg border border-border bg-muted p-3 text-sm text-muted-foreground">
      {children}
    </p>
  );
}

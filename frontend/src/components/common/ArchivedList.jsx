import { Archive, ArchiveRestore, Trash2 } from "lucide-react";

import { Button } from "../ui/button";
import { EmptyState } from "../ui/empty-state";
import { IconButton } from "../ui/icon-button";
import { formatTimestamp } from "../../lib/formatters";
import { capitalize } from "../../lib/text";

// The "Archived" tab used by accounts and categories, and the "Deleted" tab
// of transactions (verb="deleted").
// items: [{ id, title, subtitle, archivedAt, source }]
// plural: e.g. "categories"; defaults to the noun plus "s"
export function ArchivedList({
  noun,
  plural = `${noun}s`,
  verb = "archived",
  items,
  onRestore,
  onDelete,
}) {
  const Verb = capitalize(verb);
  const Plural = capitalize(plural);

  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">
        {Verb} {plural} can be restored here, or deleted for good.
      </p>

      {items.length === 0 ? (
        <EmptyState
          icon={Archive}
          title={`No ${verb} ${plural}`}
          description={`${Plural} you ${verb === "deleted" ? "delete" : "archive"} will appear here.`}
        />
      ) : (
        items.map((item) => (
          <div
            key={item.id}
            className="flex items-center gap-3 rounded-xl border border-border bg-card p-4"
          >
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-card-foreground">
                {item.title}
              </p>

              <p className="mt-1 text-xs text-muted-foreground">
                {[
                  item.subtitle,
                  item.archivedAt &&
                    `${Verb} ${formatTimestamp(item.archivedAt)}`,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            </div>

            <Button
              size="sm"
              variant="outline"
              onClick={() => onRestore(item.source)}
            >
              <ArchiveRestore />
              Restore
            </Button>
            <IconButton
              icon={Trash2}
              tone="destructive"
              label={`Delete ${item.title} permanently`}
              onClick={() => onDelete(item.source)}
            />
          </div>
        ))
      )}
    </div>
  );
}

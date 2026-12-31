import { Button } from "../ui/button";
import { LoadState } from "../common/LoadState";
import { useNotifications } from "../providers/useNotifications";
import { useApiData } from "../../hooks/useApiData";
import { createApi } from "../../lib/api";
import { formatTimestamp } from "../../lib/formatters";

const sentence = ({ action, entity_type: type, new_values: values }) => {
  const text = `${type} ${action}`;
  return `${text[0].toUpperCase()}${text.slice(1)}${values?.name ? `: ${values.name}` : ""}`;
};

// Settings section: the latest changes to the user's data.
export function ActivityLog() {
  const api = createApi();
  const { toast, confirm } = useNotifications();
  const { data, setData, error } = useApiData("/activity");

  async function handleClear() {
    const confirmed = await confirm({
      title: "Clear the activity log?",
      description:
        "Every entry is deleted for good, including older ones not shown. Your data is not affected.",
      confirmText: "Clear log",
      variant: "destructive",
    });
    if (!confirmed) return;

    try {
      await api.delete("/activity");
      setData({ activity: [] });
      toast.success("Activity log cleared.");
    } catch (err) {
      toast.error(err.message || "Unable to clear the log.");
    }
  }

  return (
    <section className="space-y-3">
      <div className="flex items-end justify-between gap-3 px-1">
        <div>
          <h2 className="text-sm font-semibold">Activity log</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            The last 100 changes. Amounts and notes are not recorded.
          </p>
        </div>
        {data?.activity.length > 0 && (
          <Button size="sm" variant="outline" onClick={handleClear}>
            Clear
          </Button>
        )}
      </div>

      <div className="rounded-xl border border-border bg-card text-card-foreground">
        {!data ? (
          <LoadState error={error} />
        ) : data.activity.length === 0 ? (
          <p className="px-4 py-4 text-sm text-muted-foreground sm:px-5">
            No changes yet.
          </p>
        ) : (
          <ul className="max-h-80 divide-y divide-border overflow-y-auto">
            {data.activity.map((entry) => (
              <li
                key={entry.audit_log_id}
                className="flex justify-between gap-4 px-4 py-2.5 text-sm sm:px-5"
              >
                <span className="min-w-0 truncate">
                  {sentence(entry)}
                  {entry.new_values?.via_token && (
                    <span className="text-muted-foreground"> (API token)</span>
                  )}
                </span>
                <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                  {formatTimestamp(entry.created_at)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

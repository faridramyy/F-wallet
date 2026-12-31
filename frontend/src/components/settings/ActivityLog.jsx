import { Button } from "../ui/button";
import { LoadState } from "../common/LoadState";
import { SettingsGroup, SettingsNote } from "./SettingsGroup";
import { useAction } from "../../hooks/useAction";
import { useApiData } from "../../hooks/useApiData";
import { api } from "../../lib/api";
import { formatTimestamp } from "../../lib/formatters";
import { capitalize } from "../../lib/text";

const sentence = ({ action, entity_type: type, new_values: values }) => {
  return `${capitalize(`${type} ${action}`)}${values?.name ? `: ${values.name}` : ""}`;
};

// Settings section: the latest changes to the user's data.
export function ActivityLog() {
  const run = useAction();
  const { data, setData, error } = useApiData("/activity");

  const handleClear = () =>
    run(
      async () => {
        await api.delete("/activity");
        setData({ activity: [] });
      },
      {
        ask: {
          title: "Clear the activity log?",
          description:
            "Every entry is deleted for good, including older ones not shown. Your data is not affected.",
          confirmText: "Clear log",
          variant: "destructive",
        },
        success: "Activity log cleared.",
        failure: "Unable to clear the log.",
      },
    );

  return (
    <SettingsGroup
      title="Activity log"
      description="The last 100 changes. Amounts and notes are not recorded."
      action={
        data?.activity.length > 0 && (
          <Button size="sm" variant="outline" onClick={handleClear}>
            Clear
          </Button>
        )
      }
    >
      {!data ? (
        <LoadState error={error} />
      ) : data.activity.length === 0 ? (
        <SettingsNote>No changes yet.</SettingsNote>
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
    </SettingsGroup>
  );
}

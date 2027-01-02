import { Button } from "../ui/button";
import { LoadState } from "../common/LoadState";
import { SettingsGroup, SettingsNote } from "./SettingsGroup";
import { useAction } from "../../hooks/useAction";
import { useApiData } from "../../hooks/useApiData";
import { api } from "../../lib/api";
import {
  activityChanges,
  activityDetails,
  activityTitle,
} from "../../lib/activity";
import { formatTimestampWithTime } from "../../lib/formatters";

function ActivityRow({ entry }) {
  const details = activityDetails(entry);
  const changes = activityChanges(entry);

  return (
    <li className="px-4 py-2.5 text-sm sm:px-5">
      <div className="flex items-baseline justify-between gap-4">
        <span className="min-w-0 wrap-break-word">{activityTitle(entry)}</span>
        <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
          {formatTimestampWithTime(entry.created_at)}
        </span>
      </div>
      <div className="text-xs leading-relaxed wrap-break-word text-muted-foreground">
        {details && <p>{details}</p>}
        {changes && <p>Changed: {changes}</p>}
        {entry.new_values?.via_token && (
          <p>API token{entry.token_name && `: ${entry.token_name}`}</p>
        )}
      </div>
    </li>
  );
}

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
            <ActivityRow key={entry.audit_log_id} entry={entry} />
          ))}
        </ul>
      )}
    </SettingsGroup>
  );
}

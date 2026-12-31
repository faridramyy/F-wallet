import { useEffect, useState } from "react";
import { Ban, KeyRound, Plus, Trash2 } from "lucide-react";
import { cn } from "cn";

import { CreateTokenDialog } from "./CreateTokenDialog";
import { NewTokenDialog } from "./NewTokenDialog";
import { SettingsGroup, SettingsNote } from "./SettingsGroup";
import { Button } from "../ui/button";
import { IconButton } from "../ui/icon-button";
import { useNotifications } from "../providers/useNotifications";
import { useAction } from "../../hooks/useAction";
import { useApiData } from "../../hooks/useApiData";
import { api } from "../../lib/api";
import { removeById, replaceById } from "../../lib/collections";
import { askDeleteForever } from "../../lib/dialogs";
import { formatTimestamp } from "../../lib/formatters";

const isExpired = (token) =>
  token.expires_at && new Date(token.expires_at) <= new Date();

function tokenStatus(token) {
  if (token.status === "revoked") return "Revoked";
  if (isExpired(token)) return "Expired";
  return null;
}

function tokenDetails(token) {
  const parts = [`Created ${formatTimestamp(token.created_at)}`];

  parts.push(
    token.last_used_at
      ? `Last used ${formatTimestamp(token.last_used_at)}`
      : "Never used",
  );

  if (token.status === "revoked") {
    parts.push(`Revoked ${formatTimestamp(token.revoked_at)}`);
  } else if (token.expires_at) {
    parts.push(
      `${isExpired(token) ? "Expired" : "Expires"} ${formatTimestamp(token.expires_at)}`,
    );
  } else {
    parts.push("No expiry");
  }

  return parts.join(" · ");
}

function TokenRow({ token, onRevoke, onDelete }) {
  const status = tokenStatus(token);

  return (
    <li className="flex items-center gap-3 px-4 py-3 sm:px-5">
      <KeyRound
        aria-hidden="true"
        className={cn(
          "size-4 shrink-0",
          status ? "text-muted-foreground/50" : "text-muted-foreground",
        )}
      />

      <div className="min-w-0 flex-1">
        <p
          className={cn(
            "flex items-center gap-2 truncate text-sm font-medium",
            status && "text-muted-foreground",
          )}
        >
          <span className="truncate">{token.token_name}</span>
          {token.token_last_four && (
            <code
              className="shrink-0 text-xs font-normal text-muted-foreground"
              title="Last 4 characters of the token"
            >
              fw_…{token.token_last_four}
            </code>
          )}
          {status && (
            <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-xs font-normal">
              {status}
            </span>
          )}
        </p>
        <p className="mt-0.5 truncate text-xs text-muted-foreground">
          {tokenDetails(token)}
        </p>
      </div>

      <IconButton
        label={`${status ? "Delete" : "Revoke"} ${token.token_name}`}
        icon={status ? Trash2 : Ban}
        tone="destructive"
        onClick={() => (status ? onDelete(token) : onRevoke(token))}
      />
    </li>
  );
}

// Settings section: personal API tokens for scripts such as an iPhone
// Shortcut. Lists them, creates one (shown once) and revokes them.
export function ApiTokensSection() {
  const { toast } = useNotifications();
  const run = useAction();
  const { data, setData, error, retry } = useApiData("/api-tokens");
  const [creating, setCreating] = useState(false);
  const [newToken, setNewToken] = useState(null);

  const tokens = data?.api_tokens;
  const updateTokens = (change) =>
    setData((current) => ({ api_tokens: change(current?.api_tokens ?? []) }));

  useEffect(() => {
    if (error) toast.error(error);
  }, [error, toast]);

  async function handleCreate(body) {
    const { data: created } = await api.post("/api-tokens", body);
    updateTokens((list) => [created.api_token, ...list]);
    setNewToken(created.token);
  }

  const handleRevoke = (token) =>
    run(
      async () => {
        const { data: revoked } = await api.delete(
          `/api-tokens/${token.api_token_id}`,
        );
        updateTokens((list) =>
          replaceById(list, "api_token_id", revoked.api_token),
        );
      },
      {
        ask: {
          title: "Revoke token?",
          description: `Anything using "${token.token_name}" will stop working right away. This can't be undone.`,
          confirmText: "Revoke token",
          variant: "destructive",
        },
        success: "Token revoked.",
        failure: "Couldn't revoke the token.",
      },
    );

  const handleDelete = (token) =>
    run(
      async () => {
        await api.delete(`/api-tokens/${token.api_token_id}/permanent`);
        updateTokens((list) =>
          removeById(list, "api_token_id", token.api_token_id),
        );
      },
      {
        ask: askDeleteForever({
          name: token.token_name,
          consequence: "Transactions it added stay.",
        }),
        success: "Token deleted.",
        failure: "Couldn't delete the token.",
      },
    );

  let body;

  if (error) {
    body = (
      <div className="flex items-center justify-between gap-3 px-4 py-4 sm:px-5">
        <p className="text-sm text-muted-foreground">Tokens didn't load.</p>
        <Button variant="outline" size="sm" onClick={retry}>
          Try again
        </Button>
      </div>
    );
  } else if (!tokens) {
    body = <SettingsNote>Loading…</SettingsNote>;
  } else if (tokens.length === 0) {
    body = (
      <SettingsNote>
        No tokens yet. Create one to add transactions from an iPhone Shortcut or
        a script.
      </SettingsNote>
    );
  } else {
    body = (
      <ul className="divide-y divide-border">
        {tokens.map((token) => (
          <TokenRow
            key={token.api_token_id}
            token={token}
            onRevoke={handleRevoke}
            onDelete={handleDelete}
          />
        ))}
      </ul>
    );
  }

  return (
    <>
      <SettingsGroup
        title="API tokens"
        description="For iPhone Shortcuts and scripts. A token can only add transactions."
        action={
          <Button
            size="sm"
            variant="outline"
            className="shrink-0"
            onClick={() => setCreating(true)}
          >
            <Plus />
            New token
          </Button>
        }
      >
        {body}
      </SettingsGroup>

      {creating && (
        <CreateTokenDialog
          onClose={() => setCreating(false)}
          onSave={handleCreate}
        />
      )}

      {newToken && (
        <NewTokenDialog token={newToken} onClose={() => setNewToken(null)} />
      )}
    </>
  );
}

import { useState } from "react";
import { arrayMove } from "@dnd-kit/sortable";
import { Archive, CreditCard, Landmark, Plus, Wallet } from "lucide-react";

import { Button } from "../components/ui/button";
import { EmptyState } from "../components/ui/empty-state";
import { StatCard, StatGrid } from "../components/ui/stat-card";
import { TabBar } from "../components/ui/tab-bar";
import { ArchivedList } from "../components/common/ArchivedList";
import { CountLabel, PageToolbar } from "../components/common/PageToolbar";
import { SortableList } from "../components/common/SortableList";
import { AccountCard } from "../components/accounts/AccountCard";
import { AccountDialog } from "../components/accounts/AccountDialog";
import { useAppData } from "../components/providers/useAppData";
import { updateLists, useRecordActions } from "../hooks/useRecordActions";
import { useSaveOrder } from "../hooks/useSaveOrder";
import { getAccountType, summarizeAccounts } from "../lib/accounts";
import { formatCents } from "../lib/formatters";

export function AccountsPage() {
  // Loaded once at startup (see AppDataProvider); no fetching in this page.
  const {
    accounts,
    setAccounts,
    archivedAccounts,
    setArchivedAccounts,
    currency,
    reload,
  } = useAppData();

  const [activeTab, setActiveTab] = useState("active");
  // null = closed, {} = creating, { account } = editing
  const [dialog, setDialog] = useState(null);

  const editingAccount = dialog?.account ?? null;

  const actions = useRecordActions({
    path: "/accounts",
    noun: "account",
    idKey: "account_id",
    nameKey: "account_name",
    archiveNote: (name) =>
      `Are you sure you want to archive "${name}"? It will no longer appear in your active accounts, and you can restore it from the Archived tab.`,
    deleteNote:
      "Every transaction and recurring transaction on it is deleted too, and so are its transfers and refunds, which changes the balance of the other accounts involved.",
    ...updateLists("account_id", setAccounts, setArchivedAccounts),
    // Transactions, balances and categories all changed.
    onDeleted: reload,
  });

  const { savingOrder, saveOrder } = useSaveOrder({
    listKey: "accounts",
    noun: "account",
    idKey: "account_id",
    list: accounts,
    setList: setAccounts,
  });

  const money = (cents) => formatCents(cents, currency);
  const totals = summarizeAccounts(accounts);
  const hasCardLimits = totals.limitCents > 0;

  const openCreate = () => setDialog({});

  return (
    <div className="space-y-6">
      <StatGrid columns={3}>
        <StatCard
          icon={Wallet}
          label="Net money"
          value={money(totals.netCents)}
          valueClassName={totals.netCents < 0 ? "text-destructive" : undefined}
          description="What is left after clearing all debt"
        />
        <StatCard
          icon={CreditCard}
          tone={totals.debtCents > 0 ? "expense" : "default"}
          label="Card debt"
          value={money(totals.debtCents)}
          description="What you currently owe"
        />
        <StatCard
          icon={Landmark}
          tone="income"
          label="Available credit"
          value={hasCardLimits ? money(totals.availableCents) : "—"}
          description={
            hasCardLimits
              ? "Left to spend on your cards"
              : "Add a credit limit to a card to see this"
          }
        />
      </StatGrid>

      <PageToolbar
        actions={
          activeTab === "active" && (
            <Button onClick={openCreate}>
              <Plus />
              New account
            </Button>
          )
        }
      >
        <TabBar
          aria-label="Accounts to show"
          value={activeTab}
          onValueChange={setActiveTab}
          className="lg:w-72"
          items={[
            {
              value: "active",
              icon: Wallet,
              label: <CountLabel label="Active" count={accounts.length} />,
            },
            {
              value: "archived",
              icon: Archive,
              label: (
                <CountLabel label="Archived" count={archivedAccounts.length} />
              ),
            },
          ]}
        />
      </PageToolbar>

      {activeTab === "archived" ? (
        <ArchivedList
          noun="account"
          onRestore={actions.restore}
          onDelete={actions.deleteForever}
          items={archivedAccounts.map((account) => ({
            id: account.account_id,
            title: account.account_name,
            subtitle: getAccountType(account.account_type).label,
            archivedAt: account.archived_at,
            source: account,
          }))}
        />
      ) : accounts.length === 0 ? (
        <EmptyState
          icon={Wallet}
          title="No accounts yet"
          description="Add your first account to start organizing your finances."
        >
          <Button onClick={openCreate}>
            <Plus />
            Create account
          </Button>
        </EmptyState>
      ) : (
        <SortableList
          layout="grid"
          items={accounts}
          getId={(account) => account.account_id}
          disabled={savingOrder}
          onReorder={(from, to) => saveOrder(arrayMove(accounts, from, to))}
          // auto-rows-fr: every row as tall as the tallest card, so all cards match.
          className="grid auto-rows-fr grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4"
          renderItem={(account, sortable) => (
            <AccountCard
              account={account}
              onEdit={(item) => setDialog({ account: item })}
              onArchive={actions.archive}
              {...sortable}
            />
          )}
        />
      )}

      {dialog && (
        <AccountDialog
          account={editingAccount}
          currency={currency}
          onClose={() => setDialog(null)}
          onSave={(body) => actions.save(editingAccount, body)}
        />
      )}
    </div>
  );
}

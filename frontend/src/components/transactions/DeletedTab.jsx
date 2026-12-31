import { Trash2 } from "lucide-react";

import { ArchivedList } from "../common/ArchivedList";
import { LoadState } from "../common/LoadState";
import { Button } from "../ui/button";
import { useAppData } from "../providers/useAppData";
import { useNotifications } from "../providers/useNotifications";
import { useApiData } from "../../hooks/useApiData";
import { createApi } from "../../lib/api";
import { removeById } from "../../lib/collections";
import { confirmDeleteForever } from "../../lib/dialogs";
import {
  formatCents,
  formatDateKey,
  getTransactionTitle,
} from "../../lib/formatters";

// Deleted transactions: put back, or deleted for good.
export function DeletedTab() {
  const api = createApi();
  const { currency, applySaved } = useAppData();
  const { toast, confirm } = useNotifications();
  const { data, setData, error } = useApiData("/transactions/deleted");

  if (!data) return <LoadState error={error} />;

  const { transactions } = data;

  async function handleRestore({ transaction_id: id }) {
    try {
      const { data: result } = await api.post(`/transactions/${id}/restore`);
      setData({ transactions: removeById(transactions, "transaction_id", id) });
      applySaved(result.transaction, { isNew: true });
      toast.success("Transaction restored.");
    } catch (err) {
      toast.error(err.message || "Unable to restore transaction.");
    }
  }

  async function handleDelete(transaction) {
    const { transaction_id: id } = transaction;
    const confirmed = await confirmDeleteForever(confirm, {
      name: getTransactionTitle(transaction),
      consequence: "Its deleted refunds go too.",
    });
    if (!confirmed) return;

    try {
      await api.delete(`/transactions/${id}/permanent`);
      setData({
        transactions: transactions.filter(
          (t) => t.transaction_id !== id && t.original_transaction_id !== id,
        ),
      });
      toast.success("Transaction deleted permanently.");
    } catch (err) {
      toast.error(err.message || "Unable to delete transaction.");
    }
  }

  async function handleEmpty() {
    const confirmed = await confirm({
      title: "Delete everything here?",
      description:
        "All deleted transactions are removed for good. This can't be undone.",
      confirmText: "Delete all permanently",
      variant: "destructive",
    });
    if (!confirmed) return;

    try {
      await api.delete("/transactions/deleted");
      setData({ transactions: [] });
      toast.success("Deleted permanently.");
    } catch (err) {
      toast.error(err.message || "Unable to delete transactions.");
    }
  }

  return (
    <div className="space-y-4">
      {transactions.length > 0 && (
        <div className="flex justify-end">
          <Button variant="destructive" onClick={handleEmpty}>
            <Trash2 />
            Delete all permanently
          </Button>
        </div>
      )}

      <ArchivedList
        noun="transaction"
        verb="deleted"
        onRestore={handleRestore}
        onDelete={handleDelete}
        items={transactions.map((transaction) => ({
          id: transaction.transaction_id,
          title: getTransactionTitle(transaction),
          subtitle: [
            formatCents(transaction.amount_cents, currency),
            formatDateKey(transaction.transaction_date),
            transaction.account_name,
          ]
            .filter(Boolean)
            .join(" · "),
          archivedAt: transaction.deleted_at,
          source: transaction,
        }))}
      />
    </div>
  );
}

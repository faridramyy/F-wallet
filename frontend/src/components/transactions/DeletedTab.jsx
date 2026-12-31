import { Trash2 } from "lucide-react";

import { ArchivedList } from "../common/ArchivedList";
import { LoadState } from "../common/LoadState";
import { Button } from "../ui/button";
import { useAppData } from "../providers/useAppData";
import { useAction } from "../../hooks/useAction";
import { useApiData } from "../../hooks/useApiData";
import { api } from "../../lib/api";
import { removeById } from "../../lib/collections";
import { askDeleteForever } from "../../lib/dialogs";
import {
  formatCents,
  formatDateKey,
  getTransactionTitle,
} from "../../lib/formatters";

// Deleted transactions: put back, or deleted for good.
export function DeletedTab() {
  const { currency, applySaved } = useAppData();
  const run = useAction();
  const { data, setData, error } = useApiData("/transactions/deleted");

  if (!data) return <LoadState error={error} />;

  const { transactions } = data;

  const handleRestore = ({ transaction_id: id }) =>
    run(
      async () => {
        const { data: result } = await api.post(`/transactions/${id}/restore`);
        setData({
          transactions: removeById(transactions, "transaction_id", id),
        });
        applySaved(result.transaction, { isNew: true });
      },
      {
        success: "Transaction restored.",
        failure: "Unable to restore transaction.",
      },
    );

  const handleDelete = (transaction) =>
    run(
      async () => {
        const { transaction_id: id } = transaction;
        await api.delete(`/transactions/${id}/permanent`);
        setData({
          transactions: transactions.filter(
            (t) => t.transaction_id !== id && t.original_transaction_id !== id,
          ),
        });
      },
      {
        ask: askDeleteForever({
          name: getTransactionTitle(transaction),
          consequence: "Its deleted refunds go too.",
        }),
        success: "Transaction deleted permanently.",
        failure: "Unable to delete transaction.",
      },
    );

  const handleEmpty = () =>
    run(
      async () => {
        await api.delete("/transactions/deleted");
        setData({ transactions: [] });
      },
      {
        ask: {
          title: "Delete everything here?",
          description:
            "All deleted transactions are removed for good. This can't be undone.",
          confirmText: "Delete all permanently",
          variant: "destructive",
        },
        success: "Deleted permanently.",
        failure: "Unable to delete transactions.",
      },
    );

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

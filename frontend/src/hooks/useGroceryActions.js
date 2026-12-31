import { useAction } from "./useAction";
import { useRecordActions } from "./useRecordActions";
import { useAppData } from "../components/providers/useAppData";
import { api } from "../lib/api";
import { removeById, replaceById } from "../lib/collections";
import { formatCents } from "../lib/formatters";

// Newest first, the order the API returns.
const sortPrices = (list) =>
  [...list].sort(
    (a, b) =>
      b.observed_on.localeCompare(a.observed_on) ||
      b.created_at.localeCompare(a.created_at),
  );

const byName = (key) => (a, b) => a[key].localeCompare(b[key]);

// Everything that changes the grocery data: products, stores and prices.
export function useGroceryActions() {
  const run = useAction();
  const { currency, setGroceries } = useAppData();

  // Replaces one list inside the loaded data.
  const update = (key, change) =>
    setGroceries((current) => ({ ...current, [key]: change(current[key]) }));

  // Products and stores work the same. Archived ones stay in their list.
  const recordOptions = (key, noun) => {
    const idKey = `${noun}_id`;
    const nameKey = `${noun}_name`;
    const replace = (record) =>
      update(key, (list) => replaceById(list, idKey, record));

    return {
      path: `/groceries/${key}`,
      noun,
      idKey,
      nameKey,
      archiveNote: (name) =>
        `"${name}" will be hidden and can't get new prices. Its old prices are kept, and you can restore it later.`,
      deleteNote: "All of its logged prices are deleted too.",
      onSaved: (record, { isNew }) =>
        update(key, (list) =>
          (isNew ? [...list, record] : replaceById(list, idKey, record)).sort(
            byName(nameKey),
          ),
        ),
      onArchived: replace,
      onRestored: replace,
      onDeleted: (id) => {
        update(key, (list) => removeById(list, idKey, id));
        update("prices", (list) => removeById(list, idKey, id));
      },
    };
  };

  const products = useRecordActions(recordOptions("products", "product"));
  const stores = useRecordActions(recordOptions("stores", "store"));

  async function savePrice(existing, body) {
    const { data } = existing
      ? await api.patch(`/groceries/prices/${existing.price_id}`, body)
      : await api.post("/groceries/prices", body);

    update("prices", (list) =>
      sortPrices(
        existing
          ? replaceById(list, "price_id", data.price)
          : [data.price, ...list],
      ),
    );
  }

  const deletePrice = (price, { product, store }) =>
    run(
      async () => {
        await api.delete(`/groceries/prices/${price.price_id}`);
        update("prices", (list) =>
          removeById(list, "price_id", price.price_id),
        );
      },
      {
        ask: {
          title: "Delete price?",
          description: `Delete the ${formatCents(price.price_cents, currency)} price of "${product}" at ${store}? This can't be undone.`,
          confirmText: "Delete price",
          variant: "destructive",
        },
        success: "Price deleted.",
        failure: "Unable to delete price.",
      },
    );

  return { products, stores, savePrice, deletePrice };
}

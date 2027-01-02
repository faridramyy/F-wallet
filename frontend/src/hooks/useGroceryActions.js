import { useAction } from "./useAction";
import { useRecordActions } from "./useRecordActions";
import { useAppData } from "../components/providers/useAppData";
import { api } from "../lib/api";
import { removeById, replaceById } from "../lib/collections";
import { formatCents } from "../lib/formatters";
import { sameDayPrice } from "../lib/groceries";

// Newest first, the order the API returns.
const sortPrices = (list) =>
  [...list].sort(
    (a, b) =>
      b.observed_on.localeCompare(a.observed_on) ||
      b.created_at.localeCompare(a.created_at),
  );

const byName = (key) => (a, b) => a[key].localeCompare(b[key]);

// Everything that changes the grocery data: products, stores, prices and
// the shopping list.
export function useGroceryActions() {
  const run = useAction();
  const { currency, groceries, setGroceries } = useAppData();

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
        // Only a product has one.
        update("list", (list) => list.filter((item) => item[idKey] !== id));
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
    return data.price;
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

  // Puts a product on the list, or ticks or unticks it there.
  async function saveListItem(product, body) {
    const { data } = await api.put(
      `/groceries/list/${product.product_id}`,
      body,
    );
    update("list", (list) =>
      list.some((item) => item.product_id === product.product_id)
        ? replaceById(list, "product_id", data.item)
        : [...list, data.item],
    );
  }

  const list = {
    add: (product) =>
      run(() => saveListItem(product, { is_checked: false }), {
        failure: "Unable to add it to the list.",
      }),

    tick: (product) =>
      run(() => saveListItem(product, { is_checked: true }), {
        failure: "Unable to tick it.",
      }),

    // The form shows what went wrong, so errors are passed on. Trying again is
    // safe: a price that was already logged is changed, not added.
    async logAndTick(product, body) {
      const price = await savePrice(sameDayPrice(groceries.prices, body), body);
      await saveListItem(product, {
        is_checked: true,
        price_id: price.price_id,
      });
    },

    // Its price stays in the log.
    untick: (product) =>
      run(() => saveListItem(product, { is_checked: false }), {
        failure: "Unable to put it back on the list.",
      }),

    remove: (product) =>
      run(
        async () => {
          await api.delete(`/groceries/list/${product.product_id}`);
          update("list", (items) =>
            removeById(items, "product_id", product.product_id),
          );
        },
        { failure: "Unable to remove it from the list." },
      ),

    clearTicked: () =>
      run(
        async () => {
          await api.delete("/groceries/list/checked");
          update("list", (items) => items.filter((item) => !item.is_checked));
        },
        { failure: "Unable to clear the cart." },
      ),
  };

  return { products, stores, savePrice, deletePrice, list };
}

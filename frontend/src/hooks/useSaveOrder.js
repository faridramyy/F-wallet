import { useState } from "react";

import { useNotifications } from "../components/providers/useNotifications";
import { api } from "../lib/api";

// Saves a dragged order: shows it now, and rolls back if saving fails.
//   listKey: the list's name in the API's answer, e.g. "accounts"
//   idKey:   "account_id"; the request sends it as "account_ids"
export function useSaveOrder({ listKey, noun, idKey, list, setList }) {
  const { toast } = useNotifications();
  const [savingOrder, setSavingOrder] = useState(false);

  async function saveOrder(reordered) {
    setList(reordered);
    setSavingOrder(true);

    try {
      const { data } = await api.patch(`/${listKey}/order`, {
        [`${idKey}s`]: reordered.map((item) => item[idKey]),
      });
      setList(data[listKey]);
    } catch (err) {
      setList(list);
      toast.error(err.message || `Failed to save ${noun} order.`);
    } finally {
      setSavingOrder(false);
    }
  }

  return { savingOrder, saveOrder };
}

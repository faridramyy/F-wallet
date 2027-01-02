import { useAction } from "./useAction";
import { api } from "../lib/api";
import { removeById, replaceById } from "../lib/collections";
import { askDeleteForever } from "../lib/dialogs";
import { capitalize } from "../lib/text";

// Save, archive, restore and delete for records that are archived before
// they can be deleted: accounts, categories, products and stores.
//   path:         API address, e.g. "/accounts"
//   noun:         "account"; also the record's key in the API's answers
//   archiveNote:  (name) => what archiving does, shown before it happens
//   deleteNote:   what else is deleted with it
//   onSaved(record, { isNew }), onArchived(record), onRestored(record) and
//   onDeleted(id) update the loaded data
export function useRecordActions({
  path,
  noun,
  idKey,
  nameKey,
  archiveNote,
  deleteNote,
  onSaved,
  onArchived,
  onRestored,
  onDeleted,
}) {
  const run = useAction();
  const Noun = capitalize(noun);

  return {
    // Returns the saved record. The form dialogs show their own messages, so
    // errors are passed on.
    async save(existing, body) {
      const { data } = existing
        ? await api.patch(`${path}/${existing[idKey]}`, body)
        : await api.post(path, body);
      onSaved(data[noun], { isNew: !existing });
      return data[noun];
    },

    archive: (item) =>
      run(
        async () => {
          const { data } = await api.delete(`${path}/${item[idKey]}`);
          onArchived(data[noun]);
        },
        {
          ask: {
            title: `Archive ${noun}?`,
            description: archiveNote(item[nameKey]),
            confirmText: `Archive ${noun}`,
            variant: "destructive",
          },
          success: `${Noun} archived.`,
          failure: `Unable to archive ${noun}.`,
        },
      ),

    restore: (item) =>
      run(
        async () => {
          const { data } = await api.post(`${path}/${item[idKey]}/restore`);
          onRestored(data[noun]);
        },
        {
          success: `${Noun} restored.`,
          failure: `Unable to restore ${noun}.`,
        },
      ),

    deleteForever: (item) =>
      run(
        async () => {
          await api.delete(`${path}/${item[idKey]}/permanent`);
          onDeleted(item[idKey]);
        },
        {
          ask: askDeleteForever({
            name: item[nameKey],
            consequence: deleteNote,
          }),
          success: `${Noun} deleted.`,
          failure: `Unable to delete ${noun}.`,
        },
      ),
  };
}

// The updates for records whose active and archived ones are separate lists.
export const updateLists = (idKey, setActive, setArchived) => ({
  onSaved: (record, { isNew }) =>
    setActive((list) =>
      isNew ? [...list, record] : replaceById(list, idKey, record),
    ),
  onArchived: (record) => {
    setActive((list) => removeById(list, idKey, record[idKey]));
    // Newest archived first, matching the order the server returns.
    setArchived((list) => [record, ...list]);
  },
  onRestored: (record) => {
    setArchived((list) => removeById(list, idKey, record[idKey]));
    setActive((list) => [...list, record]);
  },
});

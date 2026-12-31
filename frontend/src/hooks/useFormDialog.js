import { useState } from "react";

import { useNotifications } from "../components/providers/useNotifications";
import { changedFields, closeWithConfirm, hasChanges } from "../lib/dialogs";
import { firstError } from "../lib/validation";

// What every form dialog does: holds the form, asks before unsaved changes
// are lost, and checks, saves and reports a change. Render the dialog only
// while it should be open, so every opening starts from a fresh form.
//   initial:  the first form, or a function that makes it
//   noun:     what the form is about, for the "unsaved changes" question; a
//             function gets the form
//   idPrefix: put before a field's name to make its element id
//
// Spread `dialogProps` on <FormDialog>.
export function useFormDialog({ initial, noun, idPrefix = "", onClose }) {
  const { toast, confirm } = useNotifications();
  const [initialForm] = useState(initial);
  const [form, setForm] = useState(initialForm);
  const [saving, setSaving] = useState(false);

  const update = (changes) =>
    setForm((current) => ({ ...current, ...changes }));

  // Props for a text input bound to form[name].
  const bind = (name) => ({
    id: idPrefix + name,
    value: form[name],
    onChange: (event) => update({ [name]: event.target.value }),
  });

  // Props for a <Select> bound to form[name].
  const bindSelect = (name) => ({
    id: idPrefix + name,
    value: form[name],
    onValueChange: (value) => update({ [name]: value }),
  });

  function handleClose() {
    if (saving) return;

    closeWithConfirm({
      isDirty: hasChanges(form, initialForm),
      confirm,
      onClose,
      noun: typeof noun === "function" ? noun(form) : noun,
    });
  }

  // Checks `body` with `schema`, sends it and closes the dialog. The dialog
  // stays open when something is wrong.
  //   original: the saved record as a body; only what differs is sent
  //   send(body): makes the request, and throws when it fails
  async function save({ schema, body, original, send, success, failure }) {
    const changes = original ? changedFields(body, original) : body;

    if (original && Object.keys(changes).length === 0) return onClose();

    const problem = firstError(schema, changes);
    if (problem) return toast.error(problem);

    setSaving(true);

    try {
      await send(changes);
      if (success) toast.success(success);
      onClose();
    } catch (err) {
      toast.error(err.message || failure);
      setSaving(false);
    }
  }

  return {
    form,
    initialForm,
    update,
    bind,
    bindSelect,
    save,
    dialogProps: { onClose: handleClose, saving },
  };
}

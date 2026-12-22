import { useState } from "react";

import { FormDialog } from "../common/FormDialog";
import { Field } from "../ui/field";
import { Input } from "../ui/input";
import { Textarea } from "../ui/textarea";
import { useNotifications } from "../providers/useNotifications";
import { closeWithConfirm, hasChanges } from "../../lib/dialogs";
import { LIMITS, firstError, storeBody } from "../../lib/validation";

function StoreDialogContent({ store, onClose, onSave }) {
  const { toast, confirm } = useNotifications();

  const [initialForm] = useState(() => ({
    store_name: store?.store_name ?? "",
    location: store?.location ?? "",
    notes: store?.notes ?? "",
  }));
  const [form, setForm] = useState(initialForm);
  const [saving, setSaving] = useState(false);

  const isEditing = Boolean(store);

  const bind = (name) => ({
    id: `store_${name}`,
    value: form[name],
    onChange: (event) =>
      setForm((current) => ({ ...current, [name]: event.target.value })),
  });

  function handleClose() {
    if (saving) return;

    closeWithConfirm({
      isDirty: hasChanges(form, initialForm),
      confirm,
      onClose,
      noun: "store",
    });
  }

  async function handleSubmit(event) {
    event.preventDefault();

    const body = {
      store_name: form.store_name,
      location: form.location.trim() || null,
      notes: form.notes.trim() || null,
    };

    const problem = firstError(storeBody.create, body);
    if (problem) return toast.error(problem);

    setSaving(true);

    try {
      await onSave(body);

      toast.success(isEditing ? "Store updated." : "Store added.");
      onClose();
    } catch (err) {
      toast.error(err.message || "Unable to save store.");
      setSaving(false);
    }
  }

  return (
    <FormDialog
      title={isEditing ? "Edit store" : "New store"}
      description="A place where you buy groceries."
      onClose={handleClose}
      onSubmit={handleSubmit}
      submitLabel={isEditing ? "Save changes" : "Add store"}
      submitDisabled={!form.store_name.trim()}
      saving={saving}
    >
      <Field label="Store name" htmlFor="store_store_name">
        <Input
          {...bind("store_name")}
          maxLength={LIMITS.name}
          placeholder="e.g. No Frills"
          autoFocus
        />
      </Field>

      <Field label="Location" htmlFor="store_location">
        <Input
          {...bind("location")}
          maxLength={LIMITS.location}
          placeholder="Optional, e.g. Queen St W"
        />
      </Field>

      <Field label="Notes" htmlFor="store_notes">
        <Textarea
          {...bind("notes")}
          maxLength={LIMITS.notes}
          placeholder="Optional notes"
          rows={3}
        />
      </Field>
    </FormDialog>
  );
}

// Mounted only while open, so every opening starts from a fresh form.
export function StoreDialog(props) {
  if (!props.open) return null;

  return <StoreDialogContent key={props.store?.store_id} {...props} />;
}

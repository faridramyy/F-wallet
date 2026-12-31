import { FormDialog } from "../common/FormDialog";
import { Field } from "../ui/field";
import { Input } from "../ui/input";
import { Textarea } from "../ui/textarea";
import { useFormDialog } from "../../hooks/useFormDialog";
import { LIMITS, storeBody } from "../../lib/validation";

// Render it only while it should be open.
//   store: the one to edit; omit to create one
export function StoreDialog({ store, onClose, onSave }) {
  const { form, bind, save, dialogProps } = useFormDialog({
    initial: {
      store_name: store?.store_name ?? "",
      location: store?.location ?? "",
      notes: store?.notes ?? "",
    },
    noun: "store",
    idPrefix: "store_",
    onClose,
  });

  const isEditing = Boolean(store);

  function handleSubmit(event) {
    event.preventDefault();

    const body = {
      store_name: form.store_name,
      location: form.location.trim() || null,
      notes: form.notes.trim() || null,
    };

    save({
      schema: storeBody.create,
      body,
      send: onSave,
      success: isEditing ? "Store updated." : "Store added.",
      failure: "Unable to save store.",
    });
  }

  return (
    <FormDialog
      title={isEditing ? "Edit store" : "New store"}
      description="A place where you buy groceries."
      {...dialogProps}
      onSubmit={handleSubmit}
      submitLabel={isEditing ? "Save changes" : "Add store"}
      submitDisabled={!form.store_name.trim()}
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

import { FormDialog } from "../common/FormDialog";
import { Field } from "../ui/field";
import { Input } from "../ui/input";
import { Select } from "../ui/select";
import { Textarea } from "../ui/textarea";
import { useFormDialog } from "../../hooks/useFormDialog";
import { CATEGORY_TYPE_OPTIONS } from "../../lib/options";
import { accountOptions, categoryOptions } from "../../lib/select-options";
import { LIMITS, categoryBody } from "../../lib/validation";

function getInitialForm(category) {
  return {
    category_name: category?.category_name ?? "",
    category_type: category?.category_type ?? "expense",
    parent_category_id: category?.parent_category_id ?? "",
    default_account_id: category?.default_account_id ?? "",
    notes: category?.notes ?? "",
  };
}

// Render it only while it should be open.
//   category: the one to edit; omit to create one
export function CategoryDialog({
  category,
  categories,
  accounts,
  onClose,
  onSave,
}) {
  const { form, update, bind, bindSelect, save, dialogProps } = useFormDialog({
    initial: () => getInitialForm(category),
    noun: "category",
    onClose,
  });

  const isEditing = Boolean(category);

  function handleSubmit(event) {
    event.preventDefault();

    const body = {
      category_name: form.category_name,
      category_type: form.category_type,
      parent_category_id: form.parent_category_id || null,
      default_account_id: form.default_account_id || null,
      notes: form.notes.trim() || null,
    };

    save({
      schema: categoryBody.create,
      body,
      send: onSave,
      success: isEditing ? "Category updated." : "Category created.",
      failure: "Unable to save category.",
    });
  }

  return (
    <FormDialog
      title={isEditing ? "Edit category" : "New category"}
      description="Organize your income and expenses."
      {...dialogProps}
      onSubmit={handleSubmit}
      submitLabel={isEditing ? "Save changes" : "Create category"}
    >
      <Field label="Category name" htmlFor="category_name">
        <Input
          {...bind("category_name")}
          maxLength={LIMITS.name}
          placeholder="e.g. Groceries"
          autoFocus
        />
      </Field>

      <Field label="Category type" htmlFor="category_type">
        <Select
          {...bindSelect("category_type")}
          options={CATEGORY_TYPE_OPTIONS}
          // A parent of the other type is no longer valid.
          onValueChange={(value) =>
            update({ category_type: value, parent_category_id: "" })
          }
        />
      </Field>

      <Field label="Parent category" htmlFor="parent_category_id">
        <Select
          {...bindSelect("parent_category_id")}
          options={categoryOptions(categories, form.category_type, {
            none: "No parent (top-level)",
            // Not itself, and not one of its own sub-categories.
            exclude: category?.category_id,
          })}
        />
      </Field>

      <Field label="Default account" htmlFor="default_account_id">
        <Select
          {...bindSelect("default_account_id")}
          options={accountOptions(accounts, { none: "No default account" })}
        />
      </Field>

      <Field label="Notes" htmlFor="notes">
        <Textarea {...bind("notes")} placeholder="Optional notes" rows={3} />
      </Field>
    </FormDialog>
  );
}

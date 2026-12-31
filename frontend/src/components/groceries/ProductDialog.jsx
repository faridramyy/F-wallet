import { FormDialog } from "../common/FormDialog";
import { Field } from "../ui/field";
import { Input } from "../ui/input";
import { Select } from "../ui/select";
import { Textarea } from "../ui/textarea";
import { useFormDialog } from "../../hooks/useFormDialog";
import { UNIT_KINDS } from "../../lib/groceries";
import { LIMITS, productBody } from "../../lib/validation";

const KIND_OPTIONS = UNIT_KINDS.map((kind) => ({
  value: kind.value,
  label: kind.label,
  description: `Compared per ${kind.base}`,
}));

// Render it only while it should be open.
//   product: the one to edit; omit to create one
export function ProductDialog({ product, onClose, onSave }) {
  const { form, bind, bindSelect, save, dialogProps } = useFormDialog({
    initial: {
      product_name: product?.product_name ?? "",
      brand: product?.brand ?? "",
      unit_kind: product?.unit_kind ?? "count",
      notes: product?.notes ?? "",
    },
    noun: "product",
    idPrefix: "product_",
    onClose,
  });

  const isEditing = Boolean(product);

  function handleSubmit(event) {
    event.preventDefault();

    const body = {
      product_name: form.product_name,
      brand: form.brand.trim() || null,
      unit_kind: form.unit_kind,
      notes: form.notes.trim() || null,
    };

    save({
      schema: productBody.create,
      body,
      send: onSave,
      success: isEditing ? "Product updated." : "Product added.",
      failure: "Unable to save product.",
    });
  }

  return (
    <FormDialog
      title={isEditing ? "Edit product" : "New product"}
      description="Something you buy regularly."
      {...dialogProps}
      onSubmit={handleSubmit}
      submitLabel={isEditing ? "Save changes" : "Add product"}
      submitDisabled={!form.product_name.trim()}
    >
      <Field label="Product name" htmlFor="product_product_name">
        <Input
          {...bind("product_name")}
          maxLength={LIMITS.productName}
          placeholder="e.g. 2% milk"
          autoFocus
        />
      </Field>

      <Field label="Brand" htmlFor="product_brand">
        <Input
          {...bind("brand")}
          maxLength={LIMITS.name}
          placeholder="Optional, e.g. Natrel"
        />
      </Field>

      <Field
        label="Measured by"
        htmlFor="product_unit_kind"
        hint="Prices are compared per kg, per L or per item, so different package sizes can be compared fairly."
      >
        <Select {...bindSelect("unit_kind")} options={KIND_OPTIONS} />
      </Field>

      <Field label="Notes" htmlFor="product_notes">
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

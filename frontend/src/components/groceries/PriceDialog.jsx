import { todayKey } from "../../lib/date-keys";
import { CheckboxField } from "../common/CheckboxField";
import { FormDialog } from "../common/FormDialog";
import { NotesField } from "../common/NotesField";
import { PriceFields } from "./PriceFields";
import { Field } from "../ui/field";
import { Input } from "../ui/input";
import { Select } from "../ui/select";
import { useNotifications } from "../providers/useNotifications";
import { useFormDialog } from "../../hooks/useFormDialog";
import { centsToInput } from "../../lib/formatters";
import {
  defaultUnitForKind,
  getPackageUnit,
  priceFromForm,
} from "../../lib/groceries";
import { priceBody } from "../../lib/validation";

// Active items, plus the one already chosen if it has since been archived,
// so an old price can still be edited.
const withCurrent = (active, all, idKey, currentId) =>
  currentId && !active.some((item) => item[idKey] === currentId)
    ? [...active, ...all.filter((item) => item[idKey] === currentId)]
    : active;

function getInitialForm(price, defaults, products) {
  const productId = price?.product_id ?? defaults.product_id ?? "";
  const kind = products.find((p) => p.product_id === productId)?.unit_kind;

  return {
    product_id: productId,
    store_id: price?.store_id ?? defaults.store_id ?? "",
    price: price ? centsToInput(price.price_cents) : "",
    package_quantity: price ? String(Number(price.package_quantity)) : "1",
    package_unit: price?.package_unit ?? defaultUnitForKind(kind),
    is_sale: price?.is_sale ?? false,
    observed_on: price?.observed_on ?? todayKey(),
    notes: price?.notes ?? "",
  };
}

// Render it only while it should be open.
//   price: the one to edit; omit to log one
//   defaults: { product_id?, store_id? } to pre-fill a new price
export function PriceDialog({
  price,
  defaults = {},
  products,
  stores,
  currency,
  onClose,
  onSave,
}) {
  const { toast } = useNotifications();
  const { form, update, bind, bindSelect, save, dialogProps } = useFormDialog({
    initial: () => getInitialForm(price, defaults, products),
    noun: "price",
    idPrefix: "price_",
    onClose,
  });

  const isEditing = Boolean(price);

  const productList = withCurrent(
    products.filter((p) => !p.is_archived),
    products,
    "product_id",
    form.product_id,
  );
  const storeList = withCurrent(
    stores.filter((s) => !s.is_archived),
    stores,
    "store_id",
    form.store_id,
  );

  const product = products.find((p) => p.product_id === form.product_id);
  // A new product may be measured differently: keep the unit only if it
  // still fits.
  function handleProductChange(productId) {
    const kind = products.find((p) => p.product_id === productId)?.unit_kind;

    update({
      product_id: productId,
      package_unit:
        getPackageUnit(form.package_unit).kind === kind
          ? form.package_unit
          : defaultUnitForKind(kind),
    });
  }

  function handleSubmit(event) {
    event.preventDefault();

    const body = {
      product_id: form.product_id,
      store_id: form.store_id,
      ...priceFromForm(form),
      observed_on: form.observed_on,
      notes: form.notes.trim() || null,
    };

    if (body.price_cents === null) return toast.error("Enter a valid price.");

    return save({
      schema: priceBody.create,
      body,
      send: onSave,
      success: isEditing ? "Price updated." : "Price logged.",
      failure: "Unable to save price.",
    });
  }

  return (
    <FormDialog
      title={isEditing ? "Edit price" : "Log a price"}
      description="What a product cost at a store."
      {...dialogProps}
      onSubmit={handleSubmit}
      submitLabel={isEditing ? "Save changes" : "Log price"}
      submitDisabled={!form.product_id || !form.store_id || !form.price}
    >
      <Field label="Product" htmlFor="price_product_id">
        <Select
          {...bindSelect("product_id")}
          onValueChange={handleProductChange}
          placeholder="Choose a product"
          options={productList.map((p) => ({
            value: p.product_id,
            label: p.product_name,
            description: p.brand || undefined,
          }))}
        />
      </Field>

      <Field label="Store" htmlFor="price_store_id">
        <Select
          {...bindSelect("store_id")}
          placeholder="Choose a store"
          options={storeList.map((s) => ({
            value: s.store_id,
            label: s.store_name,
            description: s.location || undefined,
          }))}
        />
      </Field>

      <PriceFields
        form={form}
        bind={bind}
        bindSelect={bindSelect}
        product={product}
        currency={currency}
      />

      <Field label="Date" htmlFor="price_observed_on">
        <Input {...bind("observed_on")} type="date" max={todayKey()} />
      </Field>

      <CheckboxField
        label="On sale"
        hint="Sale prices are compared separately from regular prices."
        checked={form.is_sale}
        onCheckedChange={(checked) => update({ is_sale: checked })}
      />

      <NotesField {...bind("notes")} rows={2} />
    </FormDialog>
  );
}

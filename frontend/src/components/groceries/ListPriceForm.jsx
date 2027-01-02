import { useEffect, useRef } from "react";

import { CheckboxField } from "../common/CheckboxField";
import { PriceFields } from "./PriceFields";
import { Button } from "../ui/button";
import { Field } from "../ui/field";
import { Select } from "../ui/select";
import { useNotifications } from "../providers/useNotifications";
import { useFormDialog } from "../../hooks/useFormDialog";
import { todayKey } from "../../lib/date-keys";
import { priceFromForm, startingPackage } from "../../lib/groceries";
import { priceBody } from "../../lib/validation";

// Opens under a product on the list: what did it cost? Everything but the
// price is filled in from earlier ones.
//   storeId: where the last price was logged, "" when unknown
//   onSave(body): logs the price and ticks the product
//   onSkip(): only ticks it
export function ListPriceForm({
  product,
  prices,
  stores,
  storeId,
  currency,
  onSave,
  onSkip,
  onClose,
}) {
  const { toast } = useNotifications();
  const { form, update, bind, bindSelect, save, dialogProps } = useFormDialog({
    initial: () => ({
      price: "",
      store_id: storeId,
      ...startingPackage(product, prices, storeId),
      is_sale: false,
    }),
    noun: "price",
    idPrefix: "list_",
    onClose,
  });

  // All of the form in view, above the phone's menu (scroll-mb).
  const formRef = useRef(null);
  useEffect(() => {
    formRef.current.scrollIntoView?.({ block: "nearest", behavior: "smooth" });
  }, []);

  function handleSubmit(event) {
    event.preventDefault();

    const body = {
      product_id: product.product_id,
      store_id: form.store_id,
      ...priceFromForm(form),
      observed_on: todayKey(),
    };

    if (body.price_cents === null) return toast.error("Enter a valid price.");

    return save({
      schema: priceBody.create,
      body,
      send: onSave,
      success: "Price logged.",
      failure: "Unable to save price.",
    });
  }

  return (
    <form
      ref={formRef}
      onSubmit={handleSubmit}
      aria-label={`Price of ${product.product_name}`}
      className="scroll-mb-28 animate-in space-y-4 px-4 pb-4 duration-200 fade-in-0 slide-in-from-top-2 sm:pl-13"
    >
      <PriceFields
        form={form}
        bind={bind}
        bindSelect={bindSelect}
        product={product}
        currency={currency}
        autoFocus
      />

      <div className="flex items-end gap-4">
        <Field label="Store" htmlFor="list_store_id" className="flex-1">
          <Select
            {...bindSelect("store_id")}
            placeholder="Choose a store"
            options={stores.map((store) => ({
              value: store.store_id,
              label: store.store_name,
              description: store.location || undefined,
            }))}
          />
        </Field>

        <div className="pb-2">
          <CheckboxField
            label="On sale"
            checked={form.is_sale}
            onCheckedChange={(checked) => update({ is_sale: checked })}
          />
        </div>
      </div>

      <div className="flex gap-2 *:flex-1 sm:*:flex-none">
        <Button
          type="submit"
          disabled={dialogProps.saving || !form.store_id || !form.price}
        >
          {dialogProps.saving ? "Saving..." : "Save price"}
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={onSkip}
          disabled={dialogProps.saving}
        >
          Skip price
        </Button>
      </div>
    </form>
  );
}

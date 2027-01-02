import { Field } from "../ui/field";
import { Input } from "../ui/input";
import { Select } from "../ui/select";
import {
  formatUnitPrice,
  priceFromForm,
  unitPriceCents,
  unitsForKind,
} from "../../lib/groceries";

// What a package costs, its size, and what that is per kg, L or item.
//   form, bind, bindSelect: from useFormDialog, with price, package_quantity
//     and package_unit in the form
//   product: undefined until one is chosen
export function PriceFields({
  form,
  bind,
  bindSelect,
  product,
  currency,
  autoFocus,
}) {
  const body = priceFromForm(form);
  const preview =
    product && body.price_cents > 0 && body.package_quantity > 0
      ? formatUnitPrice(unitPriceCents(body), product.unit_kind, currency)
      : null;

  return (
    <>
      <div className="grid grid-cols-3 gap-3 sm:gap-4">
        <Field label="Price" htmlFor={bind("price").id}>
          <Input
            {...bind("price")}
            type="number"
            min="0.01"
            step="0.01"
            inputMode="decimal"
            placeholder="4.99"
            autoFocus={autoFocus}
          />
        </Field>

        <Field label="Package size" htmlFor={bind("package_quantity").id}>
          <Input
            {...bind("package_quantity")}
            type="number"
            min="0.001"
            step="any"
            inputMode="decimal"
            placeholder="1"
          />
        </Field>

        <Field label="Unit" htmlFor={bindSelect("package_unit").id}>
          <Select
            {...bindSelect("package_unit")}
            options={unitsForKind(product?.unit_kind ?? "count").map(
              (unit) => ({ value: unit.value, label: unit.label }),
            )}
            disabled={!product}
          />
        </Field>
      </div>

      {preview && (
        <p className="-mt-2 text-xs text-muted-foreground">
          That's <span className="font-medium text-foreground">{preview}</span>
        </p>
      )}
    </>
  );
}

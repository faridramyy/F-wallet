import { Field } from "../ui/field";
import { Input } from "../ui/input";
import { currencySymbol } from "../../lib/formatters";

// The amount leads a form: large, with the account's currency symbol.
export function AmountField({ value, onValueChange, currency }) {
  return (
    <Field label="Amount" htmlFor="amount">
      <div className="relative">
        <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-lg text-muted-foreground">
          {currencySymbol(currency)}
        </span>
        <Input
          id="amount"
          required
          inputMode="decimal"
          value={value}
          onChange={(event) => onValueChange(event.target.value)}
          placeholder="0.00"
          autoFocus
          className="h-12 pl-9 text-2xl font-semibold tabular-nums md:text-2xl"
        />
      </div>
    </Field>
  );
}

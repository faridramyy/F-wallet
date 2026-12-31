import { Field } from "../ui/field";
import { Textarea } from "../ui/textarea";
import { LIMITS } from "../../lib/validation";

// The notes of any record. Spread bind("notes") of useFormDialog into it.
export function NotesField(props) {
  return (
    <Field label="Notes" htmlFor={props.id}>
      <Textarea
        maxLength={LIMITS.notes}
        placeholder="Optional notes"
        rows={3}
        {...props}
      />
    </Field>
  );
}

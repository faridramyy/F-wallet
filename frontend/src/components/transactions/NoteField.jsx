import { useState } from "react";
import { Plus } from "lucide-react";

import { Button } from "../ui/button";
import { Field } from "../ui/field";
import { Textarea } from "../ui/textarea";
import { LIMITS } from "../../lib/validation";

// The notes of a transaction, behind "Add a note" while there are none.
//   the other props bind the text (id, value, onChange)
export function NoteField(props) {
  const [hadNotes] = useState(Boolean(props.value));
  const [open, setOpen] = useState(hadNotes);

  if (!open) {
    return (
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="-ml-2 text-muted-foreground"
        onClick={() => setOpen(true)}
      >
        <Plus />
        Add a note
      </Button>
    );
  }

  return (
    <Field label="Notes" htmlFor={props.id}>
      <Textarea
        {...props}
        maxLength={LIMITS.notes}
        rows={2}
        placeholder="Anything else to remember"
        autoFocus={!hadNotes}
      />
    </Field>
  );
}

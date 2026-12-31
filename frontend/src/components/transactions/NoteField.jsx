import { useState } from "react";
import { Plus } from "lucide-react";

import { NotesField } from "../common/NotesField";
import { Button } from "../ui/button";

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
    <NotesField
      {...props}
      rows={2}
      placeholder="Anything else to remember"
      autoFocus={!hadNotes}
    />
  );
}

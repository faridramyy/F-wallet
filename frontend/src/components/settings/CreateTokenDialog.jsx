import { FormDialog } from "../common/FormDialog";
import { Field } from "../ui/field";
import { Input } from "../ui/input";
import { Select } from "../ui/select";
import { useFormDialog } from "../../hooks/useFormDialog";
import {
  LIMITS,
  TOKEN_LIFETIMES_DAYS,
  apiTokenBody,
} from "../../lib/validation";

// Values are strings for the Select; "" means the token never expires.
const EXPIRY_OPTIONS = [
  ...TOKEN_LIFETIMES_DAYS.map((days) => ({
    value: String(days),
    label: days === 365 ? "1 year" : `${days} days`,
  })),
  { value: "", label: "Never" },
];

// Render it only while it should be open.
//   onSave(body) creates the token
export function CreateTokenDialog({ onClose, onSave }) {
  const { form, bind, bindSelect, save, dialogProps } = useFormDialog({
    initial: { name: "iPhone Shortcut", expiry: "90" },
    noun: "token",
    idPrefix: "token_",
    onClose,
  });

  function handleSubmit(event) {
    event.preventDefault();

    save({
      schema: apiTokenBody,
      body: {
        token_name: form.name,
        expires_in_days: form.expiry ? Number(form.expiry) : null,
      },
      send: onSave,
      failure: "Couldn't create the token.",
    });
  }

  return (
    <FormDialog
      title="New API token"
      description="Lets a script, like an iPhone Shortcut, add transactions. It can't read or change anything else. For a Shortcut, do this on the iPhone, so you can copy and paste the steps."
      {...dialogProps}
      onSubmit={handleSubmit}
      submitLabel="Create token"
      submitDisabled={!form.name.trim()}
    >
      <Field label="Name" htmlFor="token_name" hint="So you know what uses it.">
        <Input
          {...bind("name")}
          maxLength={LIMITS.name}
          // Selected, so typing another name replaces it.
          onFocus={(event) => event.target.select()}
          autoFocus
        />
      </Field>

      <Field label="Expires after" htmlFor="token_expiry">
        <Select {...bindSelect("expiry")} options={EXPIRY_OPTIONS} />
      </Field>
    </FormDialog>
  );
}

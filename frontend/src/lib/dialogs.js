// Closes a form dialog, asking first when it has unsaved changes.
// `confirm` comes from useNotifications().
export async function closeWithConfirm({ isDirty, confirm, onClose, noun }) {
  if (!isDirty) {
    onClose();
    return;
  }

  const discard = await confirm({
    title: "Discard changes?",
    description: `You have unsaved ${noun} changes. Are you sure you want to close?`,
    confirmText: "Discard changes",
    cancelText: "Keep editing",
    variant: "destructive",
  });

  if (discard) onClose();
}

// True when two plain form objects differ.
export const hasChanges = (current, initial) =>
  JSON.stringify(current) !== JSON.stringify(initial);

// The fields of `body` that differ from `original`, for a PATCH.
export const changedFields = (body, original) =>
  Object.fromEntries(
    Object.entries(body).filter(([key, value]) => value !== original[key]),
  );

export const INVALID_AMOUNT = "Enter a valid amount, for example 12.50.";

// confirm() options for deleting something for good. `consequence` says what
// goes with it.
export const askDeleteForever = ({ name, consequence }) => ({
  title: "Delete permanently?",
  description: `"${name}" will be deleted for good. ${consequence} This can't be undone.`,
  confirmText: "Delete permanently",
  variant: "destructive",
});

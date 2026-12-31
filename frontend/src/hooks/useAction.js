import { useNotifications } from "../components/providers/useNotifications";

// Runs something the user asked for and says how it went:
//
//   const run = useAction();
//   run(() => api.delete(path), { ask, success: "Deleted.", failure: "..." });
//
//   ask:     confirm() options; nothing happens unless the user agrees
//   failure: shown when the error has no message of its own
export function useAction() {
  const { toast, confirm } = useNotifications();

  return async (action, { ask, success, failure }) => {
    if (ask && !(await confirm(ask))) return;

    try {
      await action();
      if (success) toast.success(success);
    } catch (err) {
      toast.error(err.message || failure);
    }
  };
}

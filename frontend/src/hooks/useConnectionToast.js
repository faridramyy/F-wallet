import { useEffect } from "react";
import { toast } from "sonner";

// Says when the device loses its internet connection, for as long as it is
// gone, and when it is back.
export function useConnectionToast() {
  useEffect(() => {
    // One id, so "back online" replaces the error.
    const id = "connection";

    const showOffline = () =>
      toast.error("No internet connection", {
        id,
        description: "Changes can't be saved until you are back online.",
        duration: Infinity,
      });
    const showOnline = () =>
      toast.success("Back online", { id, description: null, duration: 4000 });

    if (!navigator.onLine) showOffline();

    window.addEventListener("offline", showOffline);
    window.addEventListener("online", showOnline);
    return () => {
      window.removeEventListener("offline", showOffline);
      window.removeEventListener("online", showOnline);
    };
  }, []);
}

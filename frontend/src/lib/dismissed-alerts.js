// Which budget alerts were dismissed. The app works alerts out itself, so the
// server has nothing to delete.
// shortcut: remembered on this device only, move to the database if alerts
// dismissed on the phone should also go away on the computer.
const STORAGE_KEY = "f-wallet-dismissed-alerts";

export function getDismissedAlerts() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) ?? [];
  } catch {
    return [];
  }
}

export function saveDismissedAlerts(ids) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(ids));
  } catch {
    // They still stay away until the page is closed.
  }
}

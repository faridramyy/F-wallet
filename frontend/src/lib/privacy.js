// Whether amounts are hidden, for the formatters, which aren't components.
// Remembered on this device, so a reload never shows them by surprise.
const STORAGE_KEY = "f-wallet-hide-amounts";

let hidden = false;

try {
  hidden = localStorage.getItem(STORAGE_KEY) === "true";
} catch {
  // Storage can be unavailable (private mode); amounts are then shown.
}

export const HIDDEN_AMOUNT = "••••";

export const amountsHidden = () => hidden;

export function setAmountsHidden(value) {
  hidden = value;

  try {
    localStorage.setItem(STORAGE_KEY, String(value));
  } catch {
    // It still applies until the page is closed.
  }
}

// For text written by the server, such as "25.00 expense, added...".
export const hideAmountsIn = (text) =>
  hidden && text ? text.replace(/\d+\.\d{2}\b/g, HIDDEN_AMOUNT) : text;

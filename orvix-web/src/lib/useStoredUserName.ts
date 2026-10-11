import { useSyncExternalStore } from "react";

const KEY = "orvix_user_name";

function read(): string {
  try {
    return (localStorage.getItem(KEY) || "").trim();
  } catch {
    // Storage unavailable (private mode / blocked site data).
    return "";
  }
}

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  return () => window.removeEventListener("storage", onChange);
}

/** Full name saved at login/signup; "" on the server and when unavailable. */
export function useStoredUserName(): string {
  return useSyncExternalStore(subscribe, read, () => "");
}

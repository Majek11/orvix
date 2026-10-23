/** Ends the session: the proxy revokes the refresh token server-side and clears the HttpOnly cookies. */
export async function logout() {
  try {
    await fetch("/api/backend/auth/logout", { method: "POST", credentials: "same-origin" });
  } catch (e) {
    console.error("Logout failed:", e);
  } finally {
    try {
      localStorage.removeItem("orvix_user_name");
    } catch {
      // Storage unavailable; nothing to clear.
    }
  }
}

/**
 * Binds a GitHub OAuth round trip to the browser tab that started it.
 *
 * The state is stored before redirecting to GitHub and must match on /github/callback. A callback
 * link crafted by someone else (e.g. to sign a victim into the attacker's account) carries a state
 * this tab never stored, so it is refused before anything is sent to the API.
 */
const KEY = "orvix_github_oauth_state";

export function rememberGitHubOAuthState(state: string) {
  try {
    sessionStorage.setItem(KEY, state);
  } catch {
    // Storage unavailable: the callback will refuse, which is the safe outcome.
  }
}

/** Returns true (and forgets the state) only if `state` is the one this tab started. */
export function consumeGitHubOAuthState(state: string): boolean {
  try {
    const expected = sessionStorage.getItem(KEY);
    sessionStorage.removeItem(KEY);
    return expected !== null && expected === state;
  } catch {
    return false;
  }
}

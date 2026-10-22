/**
 * All browser calls go to the same-origin backend-for-frontend proxy (app/api/backend), which holds
 * the session in HttpOnly cookies and forwards to the Orvix API. No token is readable by page scripts.
 */
export const API_BASE_URL = "/api/backend";

/** An API error with the HTTP status and, when the API provides one, a machine-readable code. */
export class ApiError extends Error {
  constructor(message: string, readonly status: number, readonly code?: string) {
    super(message);
    this.name = "ApiError";
  }
}

/** Plain same-origin call for public endpoints (signup, login, password reset...). */
export async function apiFetch(endpoint: string, options: RequestInit = {}): Promise<Response> {
  return fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    credentials: "same-origin",
    headers: { "Content-Type": "application/json", ...(options.headers as Record<string, string>) },
  });
}

async function toApiError(response: Response): Promise<ApiError> {
  const data = await response.json().catch(() => ({} as Record<string, unknown>));
  // Never expose raw backend exceptions to the user; use the API's message fields.
  const message = (data.message as string) || (data.error as string) || "An unexpected error occurred. Please try again.";
  return new ApiError(message, response.status, data.code as string | undefined);
}

/** Ends the local session (server clears the HttpOnly cookies) and sends the user to log in. */
export async function endSession(expired: boolean) {
  await fetch(`${API_BASE_URL}/auth/logout`, { method: "POST", credentials: "same-origin" }).catch(() => undefined);
  try {
    localStorage.removeItem("orvix_user_name");
  } catch {
    // Storage unavailable; nothing to clear.
  }
  const from = encodeURIComponent(location.pathname + location.search);
  // A full page load (not router.push) so no in-memory state from the ended session survives.
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  location.assign(`/login?${expired ? "expired=true&" : ""}from=${from}`);
}

/**
 * Authenticated call through the proxy. The proxy renews expired sessions itself; a 401 here means
 * the session is over (except RETRY: a parallel request was renewing it, so try once more).
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- callers type the JSON they expect
export async function fetchWithAuth<T = any>(endpoint: string, options: RequestInit = {}): Promise<T> {
  let response = await apiFetch(endpoint, options);

  if (response.status === 401) {
    const data = await response.clone().json().catch(() => ({}));
    if (data.code === "RETRY") {
      await new Promise((r) => setTimeout(r, 300));
      response = await apiFetch(endpoint, options);
    }
  }
  if (response.status === 401) {
    await endSession(true);
    throw new ApiError("Session expired", 401);
  }
  if (!response.ok) {
    const error = await toApiError(response);
    if (error.code === "EMAIL_NOT_VERIFIED") {
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- leave the app shell entirely
      location.assign("/verify-email-sent");
    }
    throw error;
  }

  const text = await response.text();
  return (text ? JSON.parse(text) : null) as T;
}

// ── GitHub Workflow API Helpers ──────────────────────────────────────────────

export async function getGitHubConnectUrl() {
  return fetchWithAuth('/github/connect-url');
}

export async function getGitHubStatus() {
  return fetchWithAuth('/github/status');
}

export async function disconnectGitHub() {
  return fetchWithAuth('/github/disconnect', { method: 'POST' });
}

export async function getGitHubRepositories() {
  return fetchWithAuth('/github/repositories');
}

export async function connectGitHubRepository(assignmentId: string, repoFullName: string) {
  return fetchWithAuth(`/github/assignments/${assignmentId}/repository`, {
    method: 'POST',
    body: JSON.stringify({ repoFullName })
  });
}

export async function submitGitHubPullRequest(assignmentId: string, prUrl: string) {
  return fetchWithAuth(`/github/assignments/${assignmentId}/pull-request`, {
    method: 'POST',
    body: JSON.stringify({ prUrl })
  });
}

export async function getWorkState(assignmentId: string) {
  return fetchWithAuth(`/github/assignments/${assignmentId}/work-state`);
}



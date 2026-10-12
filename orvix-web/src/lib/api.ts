export const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080/api/v1';

function getCookie(name: string) {
  const match = document.cookie.match(new RegExp('(^|;)\\s*' + name + '\\s*=\\s*([^;]+)'));
  return match ? match.pop() : '';
}

function setCookie(name: string, value: string, days: number = 7) {
  const d = new Date();
  d.setTime(d.getTime() + (days*24*60*60*1000));
  const secure = typeof location !== "undefined" && location.protocol === "https:" ? ";Secure" : "";
  document.cookie = `${name}=${value};expires=${d.toUTCString()};path=/;SameSite=Strict${secure}`;
}

/**
 * End the local session and send the user to log in. Cookies must be cleared with the same
 * path they were set with (path=/), otherwise the browser keeps them and the middleware keeps
 * treating the user as logged in, bouncing /login back into the app.
 */
function clearSessionAndRedirect(expired: boolean) {
  document.cookie = 'orvix_token=; path=/; max-age=0';
  document.cookie = 'orvix_refresh_token=; path=/; max-age=0';
  try {
    localStorage.removeItem('orvix_user_name');
  } catch {
    // Storage unavailable; nothing to clear.
  }
  const from = encodeURIComponent(location.pathname + location.search);
  window.location.href = `/login?${expired ? 'expired=true&' : ''}from=${from}`;
}

let isRefreshing = false;
let refreshSubscribers: ((token: string) => void)[] = [];

function onRefreshed(token: string) {
  refreshSubscribers.map(cb => cb(token));
  refreshSubscribers = [];
}

export async function fetchWithAuth(endpoint: string, options: RequestInit = {}): Promise<any> {
  const token = getCookie('orvix_token');

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };

  let response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers,
  });

  // Handle 401 Unauthorized with Automatic Refresh
  if (response.status === 401 && endpoint !== '/auth/login' && endpoint !== '/auth/refresh') {
    const refreshToken = getCookie('orvix_refresh_token');
    
    if (refreshToken) {
      if (!isRefreshing) {
        isRefreshing = true;
        try {
          const refreshRes = await fetch(`${API_BASE_URL}/auth/refresh`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ refreshToken })
          });
          
          if (refreshRes.ok) {
            const data = await refreshRes.json();
            setCookie('orvix_token', data.token);
            setCookie('orvix_refresh_token', data.refreshToken);
            isRefreshing = false;
            onRefreshed(data.token);
          } else {
            // Refresh failed: the session is over.
            clearSessionAndRedirect(true);
            throw new Error('Session expired');
          }
        } catch (e) {
          isRefreshing = false;
          throw e;
        }
      }
      
      // Wait for refresh to complete, then retry
      const newToken = await new Promise<string>(resolve => {
        refreshSubscribers.push(resolve);
      });
      
      headers['Authorization'] = `Bearer ${newToken}`;
      response = await fetch(`${API_BASE_URL}${endpoint}`, {
        ...options,
        headers,
      });
    } else {
      clearSessionAndRedirect(true);
      throw new Error('Session expired');
    }
  }

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    // Never expose raw backend exceptions to user, map standard error fields
    const message = errorData.message || errorData.error || 'An unexpected error occurred. Please try again.';
    throw new Error(message);
  }

  const text = await response.text();
  return text ? JSON.parse(text) : null;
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



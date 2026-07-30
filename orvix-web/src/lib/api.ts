export const API_BASE_URL = 'http://localhost:8080/api/v1';

export async function fetchWithAuth(endpoint: string, options: RequestInit = {}) {
  // simple client-side cookie extraction
  const tokenMatch = document.cookie.match(/(^|;)\s*orvix_token\s*=\s*([^;]+)/);
  const token = tokenMatch ? tokenMatch.pop() : '';

  const headers = {
    'Content-Type': 'application/json',
    ...options.headers,
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.error || 'API request failed');
  }

  const text = await response.text();
  return text ? JSON.parse(text) : null;
}

// Server-only module: imported by route handlers, never by client components.
import type { NextRequest, NextResponse } from "next/server";

/**
 * Server-side session handling for the backend-for-frontend (BFF).
 *
 * The browser never sees the API's bearer tokens. They live in HttpOnly cookies on the web origin,
 * and the route handler at /api/backend/[...path] attaches them to calls to the Orvix API.
 */

/** Access token (JWT, ~15 min). HttpOnly. */
export const ACCESS_COOKIE = "orvix_at";
/** Refresh token (7 days, rotated on use). HttpOnly. */
export const REFRESH_COOKIE = "orvix_rt";
/** Non-secret marker readable by JS and middleware: "a session exists". Holds no credential. */
export const SESSION_HINT_COOKIE = "orvix_session";

const REFRESH_MAX_AGE = 7 * 24 * 60 * 60;

/** The Orvix API base URL, e.g. https://api.example.com/api/v1. Server-only; never sent to the browser. */
export function apiBaseUrl(): string {
  return (process.env.ORVIX_API_URL || process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080/api/v1").replace(/\/$/, "");
}

/** Secure cookies everywhere except plain-HTTP local development. */
export function isSecureRequest(request: NextRequest): boolean {
  const proto = request.headers.get("x-forwarded-proto") ?? request.nextUrl.protocol.replace(":", "");
  return proto === "https" || process.env.NODE_ENV === "production" && proto !== "http";
}

/** Seconds until the JWT's exp claim (falls back to 15 minutes). The signature is checked by the API, not here. */
function secondsUntilExpiry(jwt: string): number {
  try {
    const payload = JSON.parse(Buffer.from(jwt.split(".")[1], "base64url").toString("utf8"));
    if (typeof payload.exp === "number") return Math.max(0, payload.exp - Math.floor(Date.now() / 1000));
  } catch {
    // Not a JWT we can read: use the default.
  }
  return 15 * 60;
}

export function setSessionCookies(
  response: NextResponse,
  tokens: { token: string; refreshToken: string },
  secure: boolean
) {
  const base = { httpOnly: true, secure, sameSite: "lax" as const, path: "/" };
  response.cookies.set(ACCESS_COOKIE, tokens.token, { ...base, maxAge: secondsUntilExpiry(tokens.token) });
  response.cookies.set(REFRESH_COOKIE, tokens.refreshToken, { ...base, maxAge: REFRESH_MAX_AGE });
  response.cookies.set(SESSION_HINT_COOKIE, "1", { httpOnly: false, secure, sameSite: "lax", path: "/", maxAge: REFRESH_MAX_AGE });
}

export function clearSessionCookies(response: NextResponse) {
  for (const name of [ACCESS_COOKIE, REFRESH_COOKIE, SESSION_HINT_COOKIE]) {
    response.cookies.set(name, "", { path: "/", maxAge: 0 });
  }
}

/**
 * CSRF protection for cookie-authenticated, state-changing requests: the request must come from
 * this site. Browsers send Sec-Fetch-Site and/or Origin on fetches; a cross-site form or script
 * cannot forge them. (SameSite=Lax cookies already block most cross-site POSTs; this is the second layer.)
 */
export function isSameOriginRequest(request: NextRequest): boolean {
  const site = request.headers.get("sec-fetch-site");
  if (site) return site === "same-origin";
  const origin = request.headers.get("origin");
  if (!origin) return false;
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

/** The browser's IP as seen by the web server, forwarded to the API for per-client rate limits. */
export function clientIp(request: NextRequest): string | null {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return request.headers.get("x-real-ip");
}

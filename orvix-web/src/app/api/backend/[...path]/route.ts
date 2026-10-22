import { NextRequest, NextResponse } from "next/server";
import {
  ACCESS_COOKIE,
  REFRESH_COOKIE,
  apiBaseUrl,
  clearSessionCookies,
  clientIp,
  isSameOriginRequest,
  isSecureRequest,
  setSessionCookies,
} from "@/lib/server/session";

/**
 * Backend-for-frontend proxy: /api/backend/<path> → <ORVIX_API_URL>/<path>.
 *
 * - The access and refresh tokens are HttpOnly cookies; page scripts never see them.
 * - Token-issuing responses (login, GitHub login) are intercepted: tokens go into cookies and are
 *   removed from the JSON the browser receives.
 * - Expired access tokens are refreshed here, server-side, and the request is retried once.
 * - State-changing requests must be same-origin (CSRF), on top of SameSite=Lax cookies.
 */
export const dynamic = "force-dynamic";

type Tokens = { token: string; refreshToken: string };

/** Endpoints whose successful response carries tokens that must become cookies. */
const TOKEN_ISSUING = new Set(["auth/login", "github/login/callback"]);
/** Never reachable from the browser: the proxy refreshes sessions itself. */
const BLOCKED = new Set(["auth/refresh"]);

const FORWARDED_REQUEST_HEADERS = ["content-type", "accept", "x-correlation-id"];
const FORWARDED_RESPONSE_HEADERS = ["content-type", "x-correlation-id", "cache-control"];

async function callApi(request: NextRequest, path: string, body: ArrayBuffer | undefined, accessToken?: string) {
  const headers = new Headers();
  for (const name of FORWARDED_REQUEST_HEADERS) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }
  if (accessToken) headers.set("authorization", `Bearer ${accessToken}`);
  const ip = clientIp(request);
  const bffKey = process.env.ORVIX_BFF_SHARED_SECRET;
  if (ip && bffKey) {
    headers.set("x-orvix-client-ip", ip);
    headers.set("x-orvix-bff-key", bffKey);
  }
  const url = `${apiBaseUrl()}/${path}${request.nextUrl.search}`;
  return fetch(url, { method: request.method, headers, body, redirect: "manual", cache: "no-store" });
}

/** Exchanges the refresh cookie for new tokens. "race" = another request refreshed first. */
async function refresh(request: NextRequest, refreshToken: string): Promise<Tokens | "race" | null> {
  const res = await fetch(`${apiBaseUrl()}/auth/refresh`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ refreshToken }),
    cache: "no-store",
  });
  if (res.status === 409) return "race";
  if (!res.ok) return null;
  const data = await res.json();
  return data?.token && data?.refreshToken ? { token: data.token, refreshToken: data.refreshToken } : null;
}

function copyResponse(apiResponse: Response, body: BodyInit | null): NextResponse {
  const response = new NextResponse(body, { status: apiResponse.status });
  for (const name of FORWARDED_RESPONSE_HEADERS) {
    const value = apiResponse.headers.get(name);
    if (value) response.headers.set(name, value);
  }
  return response;
}

async function handle(request: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  const { path: segments } = await ctx.params;
  // Never let an encoded "../" climb out of the API's /api/v1 prefix.
  if (segments.some((s) => s === "." || s === ".." || s.includes("/") || s.includes("\\"))) {
    return NextResponse.json({ status: 400, error: "Bad Request", message: "Invalid path." }, { status: 400 });
  }
  const path = segments.map(encodeURIComponent).join("/");
  const secure = isSecureRequest(request);

  if (BLOCKED.has(path)) {
    return NextResponse.json({ status: 404, error: "Not Found", message: "Not found." }, { status: 404 });
  }
  const unsafeMethod = !["GET", "HEAD", "OPTIONS"].includes(request.method);
  if (unsafeMethod && !isSameOriginRequest(request)) {
    return NextResponse.json(
      { status: 403, error: "Forbidden", message: "Cross-site request refused." },
      { status: 403 }
    );
  }

  const body = unsafeMethod ? await request.arrayBuffer() : undefined;
  const refreshToken = request.cookies.get(REFRESH_COOKIE)?.value;
  let accessToken = request.cookies.get(ACCESS_COOKIE)?.value;
  let renewed: Tokens | null = null;
  let sessionEnded = false;

  // Logout: the API needs the refresh token, which only the server can read.
  if (path === "auth/logout") {
    await fetch(`${apiBaseUrl()}/auth/logout`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ refreshToken: refreshToken ?? null }),
      cache: "no-store",
    }).catch(() => undefined);
    const response = new NextResponse(null, { status: 204 });
    clearSessionCookies(response);
    return response;
  }

  // Access cookie expired (the browser dropped it) but a refresh cookie remains: renew first.
  if (!accessToken && refreshToken) {
    const result = await refresh(request, refreshToken);
    if (result === "race") {
      return NextResponse.json({ status: 401, code: "RETRY", message: "Session is being renewed." }, { status: 401 });
    }
    if (result) {
      renewed = result;
      accessToken = result.token;
    } else {
      sessionEnded = true;
    }
  }

  let apiResponse = await callApi(request, path, body, accessToken);

  // Rejected access token (revoked or expired in flight): renew once and retry.
  if (apiResponse.status === 401 && refreshToken && !renewed && !sessionEnded) {
    const result = await refresh(request, refreshToken);
    if (result === "race") {
      return NextResponse.json({ status: 401, code: "RETRY", message: "Session is being renewed." }, { status: 401 });
    }
    if (result) {
      renewed = result;
      apiResponse = await callApi(request, path, body, result.token);
    } else {
      sessionEnded = true;
    }
  }

  let response: NextResponse;
  if (TOKEN_ISSUING.has(path) && apiResponse.ok) {
    const data = await apiResponse.json();
    const { token, refreshToken: newRefresh, ...rest } = data ?? {};
    response = NextResponse.json(rest, { status: apiResponse.status });
    if (token && newRefresh) setSessionCookies(response, { token, refreshToken: newRefresh }, secure);
    return response;
  }

  response = copyResponse(apiResponse, apiResponse.status === 204 ? null : await apiResponse.arrayBuffer());
  if (renewed) setSessionCookies(response, renewed, secure);
  if (sessionEnded) clearSessionCookies(response);
  return response;
}

export const GET = handle;
export const POST = handle;
export const PUT = handle;
export const PATCH = handle;
export const DELETE = handle;

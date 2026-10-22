import { NextRequest, NextResponse } from "next/server";
import { ACCESS_COOKIE, apiBaseUrl, clientIp } from "@/lib/server/session";
import { cspAllows, type IntegrationStatus } from "@/lib/integrations";

/**
 * The web app's half of the admin integration status: configuration that only the web server knows
 * (API URL, proxy secret, the CSP baked in at build time, error monitoring). Administrators only:
 * access is decided by the API, by fetching its own integration report with the caller's session.
 * Never returns secret values.
 */
export const dynamic = "force-dynamic";

const DEV_BFF_SECRET = "local-bff-shared-secret-for-dev-only";

function isLocalRequest(request: NextRequest): boolean {
  const host = (request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? "").split(":")[0];
  return host === "localhost" || host === "127.0.0.1";
}

export async function GET(request: NextRequest) {
  // Production rules apply to production builds, except when served on this machine (a local verification build).
  const prod = process.env.NODE_ENV === "production" && !isLocalRequest(request);
  const token = request.cookies.get(ACCESS_COOKIE)?.value;
  if (!token) return NextResponse.json({ status: 401, message: "Authentication required." }, { status: 401 });

  const headers: Record<string, string> = { authorization: `Bearer ${token}`, accept: "application/json" };
  const ip = clientIp(request);
  const bffKey = process.env.ORVIX_BFF_SHARED_SECRET;
  if (ip && bffKey) {
    headers["x-orvix-client-ip"] = ip;
    headers["x-orvix-bff-key"] = bffKey;
  }
  let apiReport: IntegrationStatus[];
  try {
    const res = await fetch(`${apiBaseUrl()}/admin/integrations`, { headers, cache: "no-store" });
    if (!res.ok) {
      return NextResponse.json({ status: res.status, message: "Not allowed." }, { status: res.status === 401 ? 401 : 403 });
    }
    apiReport = await res.json();
  } catch {
    return NextResponse.json([webApi(false, prod)]);
  }
  const meet = apiReport.find((i) => i.key === "meet");
  return NextResponse.json([webApi(true, prod), proxySecret(prod), meetCsp(meet), errorMonitoring(), hsts(prod)]);
}

function item(
  key: string,
  name: string,
  state: IntegrationStatus["state"],
  summary: string,
  envVars: string[],
  details: Record<string, string> = {},
  liveCheck = false
): IntegrationStatus {
  return { key, name, state, requiredForLaunch: key !== "web_error_monitoring", summary, envVars, details, liveCheck };
}

function webApi(reached: boolean, isProd: boolean): IntegrationStatus {
  const configured = process.env.ORVIX_API_URL || process.env.NEXT_PUBLIC_API_URL;
  const url = apiBaseUrl();
  const vars = ["ORVIX_API_URL"];
  if (!reached) return item("web_api", "Web server → API", "FAILING", `The web server could not reach the API at ${url}.`, vars, { apiUrl: url });
  if (isProd && (!configured || !url.startsWith("https://") || url.includes("localhost"))) {
    return item("web_api", "Web server → API", "MISCONFIGURED", "ORVIX_API_URL must be the API's https:// URL ending in /api/v1.", vars, { apiUrl: url });
  }
  return item("web_api", "Web server → API", "OK", `The web server reached the API at ${url}.`, vars, { apiUrl: url });
}

function proxySecret(isProd: boolean): IntegrationStatus {
  const secret = process.env.ORVIX_BFF_SHARED_SECRET;
  const vars = ["ORVIX_BFF_SHARED_SECRET (same value as the API)"];
  const name = "Web proxy shared secret";
  if (!secret) {
    return item("web_bff_secret", name, "MISCONFIGURED", "Not set: every user shares one login rate limit, so one person can lock everyone out.", vars);
  }
  if (secret === DEV_BFF_SECRET) {
    return isProd
      ? item("web_bff_secret", name, "MISCONFIGURED", "Uses the public development value.", vars)
      : item("web_bff_secret", name, "CONFIGURED", "Uses the public development value (fine locally; set a real one in production).", vars);
  }
  if (new TextEncoder().encode(secret).length < 32) return item("web_bff_secret", name, "MISCONFIGURED", "Must be at least 32 bytes.", vars);
  return item("web_bff_secret", name, "CONFIGURED", "Set. \"Web app ↔ API link\" above confirms both sides hold the same value.", vars);
}

function meetCsp(meet: IntegrationStatus | undefined): IntegrationStatus {
  const connectSrc = process.env.ORVIX_BUILD_CSP_CONNECT_SRC ?? "";
  const vars = ["ORVIX_CSP_CONNECT_SRC (at build time)"];
  const name = "Browser access to the meeting server";
  const serverUrl = meet?.details?.serverUrl;
  if (!serverUrl || meet?.state === "OFF") {
    return item("web_meet_csp", name, "OFF", "Meet is off on the API, so nothing to allow yet.", vars, { connectSrc });
  }
  const https = serverUrl.replace(/^ws/, "http");
  const missing = [serverUrl, https].filter((u) => !cspAllows(connectSrc, u));
  if (missing.length) {
    return item("web_meet_csp", name, "MISCONFIGURED",
      `This build's Content-Security-Policy blocks ${missing.join(" and ")}: the meeting room would never connect. ` +
      `Rebuild the web app with ORVIX_CSP_CONNECT_SRC="${serverUrl} ${https}".`, vars, { connectSrc, serverUrl });
  }
  return item("web_meet_csp", name, "CONFIGURED", `This build allows the browser to connect to ${serverUrl}.`, vars, { connectSrc, serverUrl });
}

function errorMonitoring(): IntegrationStatus {
  const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;
  const vars = ["NEXT_PUBLIC_SENTRY_DSN (at build time)", "NEXT_PUBLIC_SENTRY_ENVIRONMENT"];
  const name = "Web error monitoring (Sentry)";
  if (!dsn) return item("web_error_monitoring", name, "OFF", "Not configured. Browser and web-server errors are not reported.", vars);
  let host = "";
  try {
    host = new URL(dsn).host;
  } catch {
    return item("web_error_monitoring", name, "MISCONFIGURED", "NEXT_PUBLIC_SENTRY_DSN is not a valid DSN.", vars);
  }
  return item("web_error_monitoring", name, "CONFIGURED", "Browser and web-server errors are reported. Send a test event from this browser.",
    vars, { ingestHost: host }, true);
}

function hsts(isProd: boolean): IntegrationStatus {
  const on = process.env.ORVIX_BUILD_HSTS === "on";
  const vars = ["ORVIX_ENABLE_HSTS (at build time; leave unset in production)"];
  if (!on && !isProd) {
    return item("web_hsts", "HTTPS-only (HSTS)", "CONFIGURED", "Off in this local build, as it should be over plain HTTP. Production builds turn it on.", vars);
  }
  return on
    ? item("web_hsts", "HTTPS-only (HSTS)", "CONFIGURED", "Browsers are told to use HTTPS for this site from now on.", vars)
    : item("web_hsts", "HTTPS-only (HSTS)", "OFF", "Off in this build. Fine for local or plain-HTTP builds; turn it on for the real site.", vars);
}

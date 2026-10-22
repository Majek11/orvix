/**
 * Removes credentials and personal data from text before it leaves for error monitoring. Orvix URLs
 * carry bearer secrets in places (email-verification and reset tokens in paths, OAuth code/state in
 * query strings), and error messages can echo emails. Mirrors the API's SentryScrubber.
 */
const PATTERNS: [RegExp, string][] = [
  [/(\/(?:verify-email|reset-password|password-reset)\/)[^/?#\s"']+/g, "$1[redacted]"],
  [/([?&](?:token|code|state|refreshToken|refresh_token|access_token)=)[^&#\s"']+/g, "$1[redacted]"],
  [/(Bearer\s+)[A-Za-z0-9._~+/=-]+/g, "$1[redacted]"],
  [/eyJ[A-Za-z0-9_-]{5,}\.[A-Za-z0-9_-]{5,}\.[A-Za-z0-9_-]+/g, "[jwt]"],
  [/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, "[email]"],
];

export function scrub<T>(value: T): T {
  if (typeof value !== "string") return value;
  let out: string = value;
  for (const [re, replacement] of PATTERNS) out = out.replace(re, replacement);
  return out as T;
}

type Breadcrumbish = { message?: string; data?: Record<string, unknown> };
type Eventish = {
  message?: string;
  transaction?: string;
  user?: unknown;
  request?: { url?: string; query_string?: unknown; headers?: unknown; cookies?: unknown; data?: unknown };
  exception?: { values?: { value?: string }[] };
  breadcrumbs?: Breadcrumbish[];
};

export function scrubBreadcrumb<B extends Breadcrumbish>(b: B): B {
  b.message = scrub(b.message);
  if (b.data) for (const k of Object.keys(b.data)) b.data[k] = scrub(b.data[k]);
  return b;
}

/** Used as Sentry's beforeSend on the browser and the web server. */
export function scrubEvent<E extends Eventish>(event: E): E {
  event.message = scrub(event.message);
  event.transaction = scrub(event.transaction);
  delete event.user;
  if (event.request) {
    event.request.url = scrub(event.request.url);
    delete event.request.query_string;
    delete event.request.headers;
    delete event.request.cookies;
    delete event.request.data;
  }
  event.exception?.values?.forEach((v) => (v.value = scrub(v.value)));
  event.breadcrumbs?.forEach(scrubBreadcrumb);
  return event;
}

/** Sentry options shared by the browser and the web server: errors only, nothing personal. */
export const SENTRY_BASE_OPTIONS = {
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  environment: process.env.NEXT_PUBLIC_SENTRY_ENVIRONMENT || process.env.NODE_ENV,
  sendDefaultPii: false,
  tracesSampleRate: 0,
  beforeSend: scrubEvent,
  beforeBreadcrumb: scrubBreadcrumb,
};

/**
 * Client-side error reporting. A no-op unless NEXT_PUBLIC_SENTRY_DSN was set at build time; the SDK
 * is only downloaded when it is.
 */
export const MONITORING_ENABLED = Boolean(process.env.NEXT_PUBLIC_SENTRY_DSN);

export function reportError(error: unknown) {
  if (!MONITORING_ENABLED) return;
  import("@sentry/nextjs").then((Sentry) => Sentry.captureException(error)).catch(() => {});
}

/** Sends one test event from this browser; resolves to its event ID (or null when monitoring is off). */
export async function sendTestEvent(): Promise<string | null> {
  if (!MONITORING_ENABLED) return null;
  const Sentry = await import("@sentry/nextjs");
  const id = Sentry.captureMessage("Orvix integration check: test event from the web app", "info");
  await Sentry.flush(3000);
  return id;
}

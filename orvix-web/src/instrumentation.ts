import type { Instrumentation } from "next";

/** Error monitoring on the web server (Sentry). Off unless NEXT_PUBLIC_SENTRY_DSN was set at build time. */
export async function register() {
  if (process.env.NEXT_PUBLIC_SENTRY_DSN && process.env.NEXT_RUNTIME === "nodejs") {
    const [Sentry, { SENTRY_BASE_OPTIONS }] = await Promise.all([import("@sentry/nextjs"), import("@/lib/monitoring/scrub")]);
    Sentry.init(SENTRY_BASE_OPTIONS);
  }
}

export const onRequestError: Instrumentation.onRequestError = async (error, request, context) => {
  if (!process.env.NEXT_PUBLIC_SENTRY_DSN || process.env.NEXT_RUNTIME !== "nodejs") return;
  const Sentry = await import("@sentry/nextjs");
  Sentry.captureRequestError(error, request, context);
};

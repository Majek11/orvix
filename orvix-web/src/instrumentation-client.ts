// Error monitoring in the browser (Sentry). Off unless NEXT_PUBLIC_SENTRY_DSN was set at build time,
// in which case the SDK is loaded after start-up rather than in every page's bundle.
if (process.env.NEXT_PUBLIC_SENTRY_DSN) {
  Promise.all([import("@sentry/nextjs"), import("@/lib/monitoring/scrub")])
    .then(([Sentry, { SENTRY_BASE_OPTIONS }]) => Sentry.init(SENTRY_BASE_OPTIONS))
    .catch(() => {
      // Monitoring must never break the app.
    });
}

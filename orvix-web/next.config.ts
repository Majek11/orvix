import type { NextConfig } from "next";

// Signed-in app, one-off auth flows and design previews: crawlable links, but never listed in search.
const NOINDEX_PATHS = [
  "/today", "/welcome", "/journey", "/experiences", "/incidents", "/decisions", "/outcomes",
  "/reviews", "/reviewer", "/record", "/competency", "/timeline", "/mentors", "/mentor",
  "/sessions", "/onboarding", "/meet", "/preview", "/admin",
  "/verify-email", "/verify-email-sent", "/forgot-password", "/reset-password", "/github",
];

const isDev = process.env.NODE_ENV !== "production";

/**
 * Where the browser may open connections besides this site. The API is reached through the
 * same-origin /api/backend proxy, so only the media server is external. Override per environment
 * with ORVIX_CSP_CONNECT_SRC (space-separated), e.g. "wss://orvix-abc.livekit.cloud https://orvix-abc.livekit.cloud".
 */
const CONNECT_SRC =
  process.env.ORVIX_CSP_CONNECT_SRC ??
  (isDev ? "ws://localhost:7880 http://localhost:7880 ws://localhost:* " : "") + "wss://*.livekit.cloud https://*.livekit.cloud";

/**
 * Error monitoring (Sentry) is optional: when NEXT_PUBLIC_SENTRY_DSN is set at build time, the
 * browser may send error reports to that DSN's ingest host, and nowhere else.
 */
function sentryIngestOrigin(): string {
  const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;
  if (!dsn) return "";
  try {
    const url = new URL(dsn);
    return ` ${url.protocol}//${url.host}`;
  } catch {
    throw new Error("NEXT_PUBLIC_SENTRY_DSN is not a valid URL");
  }
}

const CONNECT_SRC_ALL = `${CONNECT_SRC}${sentryIngestOrigin()}`;
const HSTS_ENABLED = !isDev && process.env.ORVIX_ENABLE_HSTS !== "false";

/**
 * Content-Security-Policy. Scripts allow 'unsafe-inline' because Next.js inlines its bootstrap
 * scripts and nonces would force every page (including the static marketing site) to render
 * dynamically; the residual XSS risk is documented in docs/engineering/SECURITY_REVIEW.md. Session
 * tokens are HttpOnly, so an injected script cannot read them.
 */
const CSP = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://avatars.githubusercontent.com",
  "font-src 'self' data:",
  `connect-src 'self' ${CONNECT_SRC_ALL}`,
  "media-src 'self' blob: mediastream:",
  "worker-src 'self' blob:",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
  ...(isDev ? [] : ["upgrade-insecure-requests"]),
].join("; ");

const SECURITY_HEADERS = [
  { key: "Content-Security-Policy", value: CSP },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  // Orvix Meet needs the camera, microphone and screen capture on this site only.
  {
    key: "Permissions-Policy",
    value: "camera=(self), microphone=(self), display-capture=(self), geolocation=(), payment=(), usb=()",
  },
  // HTTPS deployments only (browsers ignore HSTS over plain HTTP; ORVIX_ENABLE_HSTS=false turns it off).
  ...(HSTS_ENABLED
    ? [{ key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" }]
    : []),
];

const nextConfig: NextConfig = {
  // Build-time values the admin integration status reports (public, never secrets).
  env: {
    ORVIX_BUILD_CSP_CONNECT_SRC: CONNECT_SRC_ALL,
    ORVIX_BUILD_HSTS: HSTS_ENABLED ? "on" : "off",
  },
  async redirects() {
    return [
      {
        // One canonical host: www → apex, permanently.
        source: "/:path*",
        has: [{ type: "host", value: "www.useorvix.site" }],
        destination: "https://useorvix.site/:path*",
        permanent: true,
      },
    ];
  },
  async headers() {
    return [
      { source: "/:path*", headers: SECURITY_HEADERS },
      ...NOINDEX_PATHS.map((path) => ({
        source: `${path}/:path*`,
        headers: [{ key: "X-Robots-Tag", value: "noindex, follow" }],
      })),
    ];
  },
  turbopack: {
    root: __dirname,
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "i.pravatar.cc",
        port: "",
        pathname: "/**",
      },
    ],
  },
};

export default nextConfig;

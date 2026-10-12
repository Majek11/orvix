import type { NextConfig } from "next";

// Signed-in app, one-off auth flows and design previews: crawlable links, but never listed in search.
const NOINDEX_PATHS = [
  "/today", "/welcome", "/journey", "/experiences", "/incidents", "/decisions", "/outcomes",
  "/reviews", "/reviewer", "/record", "/competency", "/timeline", "/mentors", "/mentor",
  "/sessions", "/onboarding", "/meet", "/preview",
  "/verify-email", "/verify-email-sent", "/forgot-password", "/reset-password", "/github",
];

const nextConfig: NextConfig = {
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
    return NOINDEX_PATHS.map((path) => ({
      source: `${path}/:path*`,
      headers: [{ key: "X-Robots-Tag", value: "noindex, follow" }],
    }));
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

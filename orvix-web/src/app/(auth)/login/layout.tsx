import type { Metadata } from "next";

// The page is a client component, so its metadata lives here. Canonical consolidates the many
// /login?from=… URLs the auth middleware produces into one indexable page.
export const metadata: Metadata = {
  title: "Log in",
  description: "Log in to Orvix to continue your engineering journey.",
  alternates: { canonical: "/login" },
};

export default function LoginLayout({ children }: { children: React.ReactNode }) {
  return children;
}

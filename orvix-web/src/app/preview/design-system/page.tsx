import type { Metadata } from "next";
import { DesignSystemShowcase } from "./showcase";

// Design system reference for review only: keep it out of search results.
export const metadata: Metadata = {
  title: "Orvix design system",
  robots: { index: false, follow: false },
};

export default function DesignSystemPage() {
  return <DesignSystemShowcase />;
}

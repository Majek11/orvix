import type { Metadata } from "next";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { MarketingNav } from "@/components/landing/MarketingNav";
import { MarketingFooter } from "@/components/landing/MarketingFooter";

// Orvix is free during early access. List only features that ship today; no invented tiers,
// trials or popularity claims.
const EARLY_ACCESS_FEATURES = [
  "Company simulations with real engineering context",
  "Production incidents and blameless postmortems",
  "Architecture decision records with review",
  "Structured engineering reviews of your work",
  "Competency progression you can track",
  "GitHub-connected pull-request workflow",
  "Book sessions with mentors as they join",
];

export const metadata: Metadata = {
  title: "Pricing",
  description: "Orvix is free during early access. Every scenario, review and mentor booking feature, no card required.",
  alternates: { canonical: "/pricing" },
};

export default function PricingPage() {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground selection:bg-primary selection:text-primary-foreground">
      <MarketingNav active="/pricing" />

      <main id="main" className="mx-auto w-full max-w-[1160px] flex-1 px-4 py-20 sm:px-8 md:py-28">
        <div className="mb-14 flex flex-col gap-6">
          <h1 className="type-display max-w-[14ch]">Free during early access</h1>
          <p className="type-lead max-w-[52ch] text-muted-foreground">
            Orvix is free while we build it with our first engineers. No card required.
          </p>
        </div>

        <div className="max-w-xl">
          <div className="relative flex flex-col rounded-2xl border bg-card p-8 shadow-md md:p-10">
            <p className="type-label text-link">Early access</p>
            <div className="type-display mt-2">$0</div>
            <p className="type-body mt-4 text-muted-foreground">
              Everything Orvix offers today, for individual backend and platform engineers.
            </p>
            <ul className="type-body mt-8 flex flex-col gap-3">
              {EARLY_ACCESS_FEATURES.map((f) => (
                <li key={f} className="flex items-center gap-3">
                  <span className="size-1.5 shrink-0 rounded-full bg-primary" />
                  <span>{f}</span>
                </li>
              ))}
            </ul>
            <Link href="/signup" className={cn(buttonVariants({ size: "xl" }), "mt-10")}>
              Get started free
            </Link>
          </div>
        </div>
      </main>

      <MarketingFooter />
    </div>
  );
}

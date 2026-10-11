import Link from "next/link";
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

export default function PricingPage() {
  return (
    <div className="flex min-h-screen flex-col bg-white font-sans text-gray-900 selection:bg-[#266DF0] selection:text-white">
      <MarketingNav active="/pricing" />

      <main className="mx-auto w-full max-w-7xl flex-1 px-6 py-24 md:px-10">
        <div className="mb-16 text-center">
          <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">Free during early access</h1>
          <p className="mx-auto mt-5 max-w-lg text-lg text-gray-600">
            Orvix is free while we build it with our first engineers. No card required.
          </p>
        </div>

        <div className="mx-auto max-w-xl">
          <div className="relative rounded-3xl border-2 border-[#266DF0] bg-white p-8 shadow-[0_20px_50px_-15px_rgba(38,109,240,0.25)] md:p-10">
            <h3 className="text-xs font-bold uppercase tracking-widest text-[#266DF0]">Early access</h3>
            <div className="mt-2 text-5xl font-semibold tracking-tight">$0</div>
            <p className="mt-4 leading-relaxed text-gray-600">
              Everything Orvix offers today, for individual backend and platform engineers.
            </p>
            <ul className="mt-8 space-y-3 text-sm font-medium text-gray-700">
              {EARLY_ACCESS_FEATURES.map((f) => (
                <li key={f} className="flex items-center gap-3">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#266DF0]" />
                  <span>{f}</span>
                </li>
              ))}
            </ul>
            <Link
              href="/signup"
              className="mt-10 block rounded-full bg-[#266DF0] py-3.5 text-center text-sm font-semibold text-white transition-colors hover:bg-blue-700"
            >
              Get started free
            </Link>
          </div>
        </div>
      </main>

      <MarketingFooter />
    </div>
  );
}

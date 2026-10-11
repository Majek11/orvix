import type { Metadata } from "next";
import { IncidentCard } from "@/components/landing/bento/IncidentCard";
import { ReviewCard } from "@/components/landing/bento/ReviewCard";

// Design prototype for review only: keep it out of search results.
export const metadata: Metadata = {
  title: "Bento prototype",
  robots: { index: false, follow: false },
};

export default function BentoPreviewPage() {
  return (
    <main className="dark orvix-bento min-h-screen px-4 py-20 sm:px-8 md:py-28">
      <div className="mx-auto max-w-[1120px]">
        <h2 className="max-w-[18ch] text-3xl font-semibold tracking-[-0.025em] text-[var(--bento-paper)] sm:text-[40px] sm:leading-[1.1]">
          What a week at PayFlow looks like
        </h2>
        <p className="mt-4 max-w-[52ch] text-base leading-relaxed text-[var(--bento-mist)]">
          Every scenario happens inside a working company, with real systems, real pressure and people who review your calls.
        </p>

        <div className="mt-12 grid grid-cols-1 gap-3 md:grid-cols-3">
          <IncidentCard className="md:row-span-1" />
          <ReviewCard className="md:col-span-2" />
        </div>

        <p className="mt-10 text-sm text-[var(--bento-mist)]">
          Prototype: hover a card with a mouse. On touch devices each card plays once as it scrolls into view.
        </p>
      </div>
    </main>
  );
}

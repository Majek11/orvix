import type { Metadata } from "next";
import { MarketingNav } from "@/components/landing/MarketingNav";
import { MarketingFooter } from "@/components/landing/MarketingFooter";

export const metadata: Metadata = {
  title: "About",
  description:
    "Why we built Orvix: the gap between a mid-level and a staff engineer isn't syntax, it's judgment about systems, trade-offs and people.",
  alternates: { canonical: "/about" },
};

export default function AboutPage() {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground selection:bg-primary selection:text-primary-foreground">
      <MarketingNav active="/about" />

      <main id="main" className="flex-1">
        <section className="mx-auto w-full max-w-[1160px] px-4 pb-16 pt-20 sm:px-8 md:pt-28">
          <h1 className="type-display max-w-[14ch]">Engineering is intent</h1>
          <p className="type-lead mt-8 max-w-[56ch] text-muted-foreground">
            We built Orvix because the gap between a mid-level engineer and a staff engineer isn&apos;t syntax
            knowledge. It&apos;s judgment about systems, trade-offs and people.
          </p>
        </section>

        <section className="mx-auto grid w-full max-w-[1160px] grid-cols-1 gap-8 border-t px-4 py-16 sm:px-8 md:grid-cols-[280px_1fr] md:gap-12 md:py-24">
          <h2 className="type-h2">Our philosophy</h2>
          <div className="flex max-w-[64ch] flex-col gap-6">
            <p className="type-lead text-muted-foreground">
              Most platforms teach you how to write code. They give you a blank editor, a failing unit test, and tell you to
              make the green light appear. That&apos;s great for learning languages, and terrible for learning engineering.
            </p>
            <p className="type-lead text-muted-foreground">
              Real engineering is messy. It&apos;s a Postgres database locking because an upstream service is retrying too
              aggressively. It&apos;s deciding between scaling a monolith or breaking off a service when your team is three
              people.
            </p>
            <p className="type-h2 border-l-2 border-primary pl-6">
              We focus on the unwritten rules, trade-offs and mental models of senior engineering.
            </p>
          </div>
        </section>
      </main>

      <MarketingFooter />
    </div>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { EngineeringWork } from "@/components/landing/EngineeringWork";
import { SoftwareApplicationJsonLd } from "@/components/seo/StructuredData";
import { HeroWorkspace } from "@/components/landing/HeroWorkspace";
import { MarketingFooter } from "@/components/landing/MarketingFooter";
import { MarketingNav } from "@/components/landing/MarketingNav";

// The learning loop is a real sequence, so it earns its numbers.
const LOOP = [
  { title: "Choose your direction", body: "Pick an engineering track aligned with the skills you want to build." },
  { title: "Work through a sprint", body: "A structured set of experiences that builds your understanding step by step." },
  { title: "Solve the challenge", body: "Design and implement your solution. Make decisions and explain your reasoning." },
  { title: "Get feedback", body: "Submit for review, see where to improve and carry it into the next challenge." },
  { title: "Build your journey", body: "A record of the work you've done, the feedback you've had and how you've grown." },
];

export const metadata: Metadata = {
  title: { absolute: "Orvix — Engineering is more than writing code" },
  description:
    "Orvix helps backend engineers build the practical skills tutorials can't teach: realistic challenges, engineering decisions, code reviews and mentorship. Free during early access.",
  alternates: { canonical: "/" },
};

export default function LandingPage() {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground selection:bg-primary selection:text-primary-foreground">
      <SoftwareApplicationJsonLd />
      <MarketingNav />

      {/* 1. The promise */}
      <section id="main" className="overflow-hidden">
        <div className="mx-auto max-w-[1160px] px-4 pb-24 pt-20 sm:px-8 md:pt-28">
          <h1 className="type-display max-w-[14ch]">Engineering is more than writing code</h1>
          <div className="mt-8 flex flex-col gap-8 md:flex-row md:items-end md:justify-between">
            <p className="type-lead max-w-[52ch] text-muted-foreground">
              Orvix helps backend engineers build the practical skills tutorials can&apos;t teach, through realistic
              challenges, engineering decisions, code submissions, reviews and mentorship.
            </p>
            <div className="flex shrink-0 flex-col gap-3">
              <div className="flex flex-col gap-3 sm:flex-row">
                <Link href="/signup" className={cn(buttonVariants({ size: "xl" }))}>
                  Start your engineering journey
                </Link>
                <Link href="#how" className={cn(buttonVariants({ size: "xl", variant: "outline" }))}>
                  Explore how it works
                </Link>
              </div>
              <span className="type-small text-muted-foreground">No endless tutorials. No guessing what to learn next.</span>
            </div>
          </div>
          <div className="mt-16">
            <HeroWorkspace />
          </div>
        </div>
      </section>

      {/* 2. The problem */}
      <section className="border-t">
        <div className="mx-auto grid max-w-[1160px] grid-cols-1 gap-12 px-4 py-24 sm:px-8 md:grid-cols-2 md:gap-16 md:py-32">
          <div className="flex flex-col gap-4">
            <h2 className="type-h1 max-w-[16ch]">The gap between learning to code and becoming an engineer</h2>
          </div>
          <div className="flex flex-col gap-8">
            <p className="type-h2 text-muted-foreground">You can build an API. Connect a database. Implement authentication.</p>
            <p className="type-h2">
              But can you design a system that handles failure? Explain your trade-offs? Make a service reliable? Review
              another engineer&apos;s solution?
            </p>
            <p className="type-lead text-muted-foreground">
              Knowing how to write code is the beginning. Understanding how to engineer software is what takes you further.
            </p>
          </div>
        </div>
      </section>

      {/* 3. The product */}
      <EngineeringWork />

      {/* 4. The learning loop */}
      <section id="how" className="mx-auto w-full max-w-[1160px] scroll-mt-16 px-4 py-24 sm:px-8 md:py-32">
        <h2 className="type-h1">Choose. Solve. Submit. Improve.</h2>
        <p className="type-lead mt-4 max-w-[52ch] text-muted-foreground">
          A clearer path, so you spend less time wondering what to learn and more time practising what matters.
        </p>
        <ol className="mt-14 grid grid-cols-1 gap-10 sm:grid-cols-2 lg:grid-cols-5 lg:gap-6">
          {LOOP.map((step, i) => (
            <li key={step.title} className="flex flex-col gap-3 border-t pt-5">
              <span className="type-code text-muted-foreground">{i + 1}</span>
              <h3 className="type-h3">{step.title}</h3>
              <p className="type-body text-muted-foreground">{step.body}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* 5. The closing invitation, flowing into the graphite footer */}
      <section className="dark relative overflow-hidden bg-background text-foreground">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[420px] bg-[radial-gradient(60%_100%_at_50%_0%,rgba(38,109,240,0.18),transparent_70%)]"
        />
        <div className="relative mx-auto flex max-w-[1160px] flex-col items-start gap-8 px-4 py-28 sm:px-8 md:py-36">
          <h2 className="type-display max-w-[14ch]">Stop wondering what to learn next</h2>
          <p className="type-lead max-w-[52ch] text-muted-foreground">
            Your engineering journey doesn&apos;t need another collection of bookmarks. It needs direction, practice and
            feedback.
          </p>
          <Link href="/signup" className={cn(buttonVariants({ size: "xl" }))}>
            Start your engineering journey
          </Link>
        </div>
      </section>

      <MarketingFooter />
    </div>
  );
}

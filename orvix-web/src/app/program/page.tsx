import type { Metadata } from "next";
import { MarketingNav } from "@/components/landing/MarketingNav";
import { MarketingFooter } from "@/components/landing/MarketingFooter";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const PHASES = [
  {
    phase: "Phase 1",
    title: "System fundamentals",
    body: "Master the primitives — database scaling, caching strategies, and API contract design — through scenarios where a monolith is fracturing under load.",
  },
  {
    phase: "Phase 2",
    title: "Event-driven architecture",
    body: "Move from synchronous to asynchronous communication. Resolve deadlocks, design message queues, and handle eventual consistency across distributed services.",
  },
  {
    phase: "Phase 3",
    title: "Incident response",
    body: "High-pressure mitigation. The database is locked, memory is leaking, latency is spiking — diagnose and stop the bleeding under a clock.",
  },
];

export const metadata: Metadata = {
  title: "How it works",
  description:
    "The Orvix curriculum: system fundamentals, event-driven architecture and incident response, practised inside simulated engineering teams and reviewed like real work.",
  alternates: { canonical: "/program" },
};

export default function ProgramPage() {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground selection:bg-primary selection:text-primary-foreground">
      <MarketingNav active="/program" />

      <main id="main" className="flex-1">
        <section className="mx-auto w-full max-w-[1160px] px-4 pb-16 pt-20 sm:px-8 md:pt-28">
          <h1 className="type-display max-w-[14ch]">The curriculum</h1>
          <p className="type-lead mt-8 max-w-[56ch] text-muted-foreground">
            This isn&apos;t a bootcamp. It&apos;s a simulation of a working engineering team, designed to move you from
            executing tasks to designing systems that survive production.
          </p>
        </section>

        <section className="mx-auto w-full max-w-[1160px] px-4 pb-24 sm:px-8 md:pb-32">
          <ol className="flex flex-col">
            {PHASES.map((p) => (
              <li key={p.phase} className="grid grid-cols-1 gap-4 border-t py-10 md:grid-cols-[280px_1fr] md:gap-12">
                <div className="flex flex-col gap-2">
                  <span className="type-small text-muted-foreground">{p.phase}</span>
                  <h2 className="type-h2">{p.title}</h2>
                </div>
                <p className="type-lead max-w-[60ch] text-muted-foreground">{p.body}</p>
              </li>
            ))}
          </ol>
          <div className="flex flex-col gap-6 border-t pt-10 sm:flex-row sm:items-center sm:justify-between">
            <p className="type-body max-w-[52ch] text-muted-foreground">
              Every phase is set inside a simulated company, and every piece of work is reviewed. Free during early access.
            </p>
            <Link href="/signup" className={cn(buttonVariants({ size: "lg" }), "shrink-0")}>
              Start free
            </Link>
          </div>
        </section>
      </main>

      <MarketingFooter />
    </div>
  );
}

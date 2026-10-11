"use client";

import { useRef } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { Check } from "lucide-react";
import { Badge } from "@/components/ui/badge";

if (typeof window !== "undefined") {
  gsap.registerPlugin(useGSAP);
}

// A track is a set of sprints; challenges are set in several simulated companies.
const SPRINTS = [
  { label: "Sprint 1 · API foundations", done: true },
  { label: "Sprint 2 · Handling failure", active: true },
  { label: "Sprint 3 · Scaling reads" },
];
const COMPANIES = ["PayFlow", "StreamBox", "MarketHub"];

const REVIEW = [
  { label: "Root cause", verdict: "Satisfied" },
  { label: "Timeline", verdict: "Satisfied" },
  { label: "Action items", verdict: "Needs work" },
];

/**
 * The hero's product composition: one scenario open in the Orvix workspace, the engineer's
 * postmortem in progress, and the review arriving on the right. One orchestrated load
 * sequence; nothing loops. Reduced motion renders the finished state.
 */
export function HeroWorkspace() {
  const root = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap
          .timeline({ defaults: { ease: "power3.out" } })
          .from("[data-frame]", { y: 28, opacity: 0, duration: 0.9 })
          .from("[data-line]", { opacity: 0, x: -6, duration: 0.4, stagger: 0.07 }, "-=0.45")
          .from("[data-review-row]", { opacity: 0, y: 6, duration: 0.35, stagger: 0.12 }, "-=0.1")
          .from("[data-review-note]", { opacity: 0, y: 6, duration: 0.4 }, "-=0.05");
      });
    },
    { scope: root }
  );

  return (
    <div ref={root} className="relative" aria-hidden="true">
      {/* Soft blue light under the frame grounds it on the page. */}
      <div className="pointer-events-none absolute inset-x-[8%] -bottom-10 top-16 -z-10 rounded-[40px] bg-primary/15 blur-3xl" />
      <div data-frame className="overflow-hidden rounded-2xl border bg-card shadow-lg">
        {/* Window chrome */}
        <div className="flex items-center gap-3 border-b bg-surface px-4 py-2.5">
          <div className="flex gap-1.5">
            <span className="size-2.5 rounded-full bg-border" />
            <span className="size-2.5 rounded-full bg-border" />
            <span className="size-2.5 rounded-full bg-border" />
          </div>
          <span className="type-code mx-auto truncate rounded-md border bg-card px-3 py-0.5 text-muted-foreground">
            useorvix.site/scenarios/cascading-failure-postmortem
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-[220px_1fr] lg:grid-cols-[220px_1fr_300px]">
          {/* Rail: track, sprints, companies */}
          <nav className="hidden flex-col gap-5 border-r bg-surface p-3 md:flex">
            <div className="flex flex-col gap-1">
              <span className="type-small px-2 pb-1 pt-1 font-medium text-foreground">Backend reliability</span>
              {SPRINTS.map((sprint) => (
                <span
                  key={sprint.label}
                  className={`type-small flex items-center gap-2 rounded-md px-2 py-1.5 ${sprint.active ? "bg-card font-medium text-foreground shadow-xs" : "text-muted-foreground"}`}
                >
                  <span className={`grid size-3.5 shrink-0 place-items-center rounded-full ${sprint.done ? "bg-success" : sprint.active ? "border-2 border-primary" : "border border-border"}`}>
                    {sprint.done && <Check className="size-2.5 text-white" strokeWidth={3.5} />}
                  </span>
                  <span className="truncate">{sprint.label}</span>
                </span>
              ))}
            </div>
            <div className="flex flex-col gap-1">
              <span className="type-small px-2 text-muted-foreground">Companies</span>
              {COMPANIES.map((company) => (
                <span key={company} className="type-small px-2 py-1 text-muted-foreground">
                  {company}
                </span>
              ))}
            </div>
          </nav>

          {/* Scenario + postmortem */}
          <div className="flex min-w-0 flex-col gap-5 p-5 sm:p-7">
            <div className="flex flex-col gap-2">
              <div className="flex flex-wrap gap-1.5">
                <Badge variant="secondary">Postmortem</Badge>
                <Badge variant="outline">Observability</Badge>
              </div>
              <h3 className="type-h2">Cascading failure postmortem</h3>
              <p className="type-small max-w-[62ch] text-muted-foreground">
                A dependency failure in the notification service caused a cascading outage that took down order processing
                for 47 minutes.
              </p>
            </div>
            <div className="flex flex-col gap-2.5 rounded-xl border bg-surface p-4">
              <span className="type-label">Your postmortem</span>
              <p data-line className="type-small">
                <span className="font-medium">Root cause.</span> Order checkout called the notification service synchronously.
                When its email provider slowed down, checkout threads blocked and the pool ran out.
              </p>
              <p data-line className="type-small">
                <span className="font-medium">Timeline.</span> 14:02 latency alert, 14:09 checkout errors, 14:31 notifications
                moved off the request path, 14:49 recovered.
              </p>
              <p data-line className="type-small text-muted-foreground">
                <span className="font-medium text-foreground">Action items.</span> Add a queue between checkout and
                notifications…
              </p>
            </div>
          </div>

          {/* Review */}
          <aside className="flex flex-col gap-3 border-t p-5 lg:border-l lg:border-t-0">
            <span className="type-label">Review</span>
            <div className="flex flex-col gap-2">
              {REVIEW.map((row) => (
                <div key={row.label} data-review-row className="flex items-center justify-between rounded-lg border bg-card px-3 py-2">
                  <span className="type-small">{row.label}</span>
                  <Badge variant={row.verdict === "Satisfied" ? "success" : "alert"}>{row.verdict}</Badge>
                </div>
              ))}
            </div>
            <div data-review-note className="flex flex-col gap-1 rounded-lg bg-accent p-3">
              <span className="type-small font-medium text-accent-foreground">Reviewer note</span>
              <p className="type-small text-accent-foreground">
                Strong root cause. Give each action item an owner and a date, and say which one you would ship first.
              </p>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}

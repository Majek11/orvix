"use client";

import { BentoCard } from "./BentoCard";

// From the product's incident #402 (payment provider timeouts).
const STEPS = [
  { time: "14:02", label: "On-call paged" },
  { time: "14:09", label: "Provider timeouts confirmed" },
  { time: "14:15", label: "Fallback provider enabled" },
  { time: "15:30", label: "Postmortem drafted" },
];

function Illustration() {
  return (
    <div className="mx-auto w-full max-w-[320px] pb-2">
      {/* Alert */}
      <div className="relative flex items-center gap-3 rounded-[10px] border border-[var(--bento-rule)] bg-[var(--bento-raised)] px-3.5 py-3 shadow-[0_12px_30px_-12px_rgba(0,0,0,0.6)]">
        <span className="relative grid size-2.5 place-items-center">
          <span data-alert-dot className="absolute size-2.5 rounded-full bg-[var(--bento-alert)]" />
          <span data-ok-dot className="absolute size-2.5 rounded-full bg-[var(--bento-ok)] opacity-0" />
        </span>
        <span className="flex-1 truncate font-mono text-[12px] text-[var(--bento-paper)]">
          Checkout errors 14.2%
        </span>
        <span className="relative h-4 w-[64px] text-right text-[11px] font-medium">
          <span data-alert-label className="absolute right-0 text-[var(--bento-alert)]">Firing</span>
          <span data-ok-label className="absolute right-0 text-[var(--bento-ok)] opacity-0">Resolved</span>
        </span>
      </div>

      {/* Timeline */}
      <div className="relative ml-[17px] mt-1">
        <div className="absolute left-0 top-0 h-full w-px bg-[var(--bento-rule)]" />
        <div data-progress className="absolute left-0 top-0 h-full w-px origin-top scale-y-0 bg-[var(--bento-signal)]" />
        <ol className="relative">
          {STEPS.map((step) => (
            <li key={step.time} data-step className="relative flex h-[46px] items-end pl-6">
              <span
                data-node
                className="absolute -left-[5px] bottom-[5px] size-[11px] rounded-full border border-[#3a404c] bg-[var(--bento-panel)]"
              />
              <span data-step-text className="flex w-full items-baseline justify-between gap-3 [&>span:first-child]:text-[var(--bento-mist)]">
                <span className="text-[13px] text-[var(--bento-paper)]">{step.label}</span>
                <span className="font-mono text-[11px] text-[var(--bento-mist)]">{step.time}</span>
              </span>
            </li>
          ))}
        </ol>
      </div>

      {/* Error rate: baseline 0.05%, spike to 14.2%, recovery after the fallback. */}
      <div className="mt-6 rounded-[10px] border border-[var(--bento-rule)] bg-[var(--bento-raised)] px-3.5 pb-2 pt-3">
        <div className="flex items-baseline justify-between">
          <span className="text-[12px] text-[var(--bento-mist)]">Checkout error rate</span>
          <span className="relative h-4 w-[56px] text-right font-mono text-[12px]">
            <span data-rate-high className="absolute right-0 text-[var(--bento-alert)]">14.2%</span>
            <span data-rate-low className="absolute right-0 text-[var(--bento-ok)] opacity-0">0.06%</span>
          </span>
        </div>
        <svg viewBox="0 0 280 64" className="mt-2 w-full" preserveAspectRatio="none">
          <line x1="0" y1="58" x2="280" y2="58" stroke="var(--bento-rule)" strokeWidth="1" />
          <polyline
            points="0,57 40,57 70,56 92,14 110,8 128,12 140,10"
            fill="none"
            stroke="var(--bento-alert)"
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
          <polyline
            data-recovery
            points="140,10 160,30 180,50 205,56 240,57 280,57"
            fill="none"
            stroke="var(--bento-ok)"
            strokeWidth="1.75"
            strokeLinejoin="round"
            pathLength={1}
            strokeDasharray="1"
            strokeDashoffset="1"
          />
        </svg>
      </div>
    </div>
  );
}

export function IncidentCard({ className }: { className?: string }) {
  return (
    <BentoCard
      className={className}
      title="Production incidents"
      description="A dependency fails and checkout errors spike. Triage it, choose the mitigation and write the postmortem."
      illustration={<Illustration />}
      buildTimeline={(tl, q) => {
        const nodes = q("[data-node]");
        const texts = q("[data-step-text]");
        tl.to(q("[data-progress]"), { scaleY: 1, duration: 1.6, ease: "none" }, 0);
        nodes.forEach((node, i) => {
          const at = i * 0.4;
          tl.to(node, { backgroundColor: "#266DF0", borderColor: "#266DF0", scale: 1.15, duration: 0.2, ease: "power3.out" }, at)
            .to(node, { scale: 1, duration: 0.25, ease: "power2.out" }, at + 0.2)
            .fromTo(texts[i].firstElementChild, { color: "#8b93a1" }, { color: "#e8ebf0", duration: 0.35, ease: "power3.out" }, at + 0.05)
            .fromTo(texts[i], { x: -4 }, { x: 0, duration: 0.35, ease: "power3.out" }, at + 0.05);
        });
        tl.to(q("[data-recovery]"), { strokeDashoffset: 0, duration: 0.7, ease: "power2.inOut" }, 0.9)
          .to(q("[data-alert-dot], [data-alert-label], [data-rate-high]"), { opacity: 0, duration: 0.2 }, 1.2)
          .to(q("[data-ok-dot], [data-ok-label], [data-rate-low]"), { opacity: 1, duration: 0.25 }, 1.25);
      }}
    />
  );
}

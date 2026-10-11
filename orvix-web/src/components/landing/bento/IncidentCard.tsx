"use client";

import { BentoCard } from "./BentoCard";

const STEPS = [
  { time: "14:09", label: "On-call paged" },
  { time: "14:16", label: "Traced to the v2.14 deploy" },
  { time: "14:22", label: "Rolled back, latency recovering" },
  { time: "15:40", label: "Postmortem drafted" },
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
          payments-api p95 2.4s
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
              <span data-step-text className="flex w-full items-baseline justify-between gap-3 opacity-30">
                <span className="text-[13px] text-[var(--bento-paper)]">{step.label}</span>
                <span className="font-mono text-[11px] text-[var(--bento-mist)]">{step.time}</span>
              </span>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

export function IncidentCard({ className }: { className?: string }) {
  return (
    <BentoCard
      className={className}
      title="Incidents that unfold like the real thing"
      description="An alert fires at PayFlow. You triage it, mitigate it and write the postmortem while the timeline keeps moving."
      illustration={<Illustration />}
      buildTimeline={(tl, q) => {
        const nodes = q("[data-node]");
        const texts = q("[data-step-text]");
        tl.to(q("[data-progress]"), { scaleY: 1, duration: 1.6, ease: "none" }, 0);
        nodes.forEach((node, i) => {
          const at = i * 0.4;
          tl.to(node, { backgroundColor: "#266DF0", borderColor: "#266DF0", scale: 1.15, duration: 0.2, ease: "power3.out" }, at)
            .to(node, { scale: 1, duration: 0.25, ease: "power2.out" }, at + 0.2)
            .fromTo(texts[i], { opacity: 0.3, x: -4 }, { opacity: 1, x: 0, duration: 0.35, ease: "power3.out" }, at + 0.05);
        });
        tl.to(q("[data-alert-dot], [data-alert-label]"), { opacity: 0, duration: 0.2 }, 1.2)
          .to(q("[data-ok-dot], [data-ok-label]"), { opacity: 1, duration: 0.25 }, 1.25);
      }}
    />
  );
}

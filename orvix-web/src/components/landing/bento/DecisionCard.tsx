"use client";

import { BentoCard } from "./BentoCard";

// Grounded in the product's "Fraud detection latency vs. accuracy" decision scenario.
const OPTIONS = [
  { label: "Keep every rule synchronous", latency: 0.85, accuracy: 0.9 },
  { label: "Score every payment asynchronously", latency: 0.2, accuracy: 0.55 },
  { label: "Fast rules inline, model async", latency: 0.35, accuracy: 0.85, chosen: true },
];

function Meter({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex items-center gap-2">
      <span className="w-[52px] text-[11px] text-muted-foreground">{label}</span>
      <span className="relative h-1 flex-1 overflow-hidden rounded-full bg-border">
        <span data-meter data-value={value} className="absolute inset-y-0 left-0 w-full origin-left scale-x-0 rounded-full bg-muted-foreground/70" />
      </span>
    </div>
  );
}

function Illustration() {
  return (
    <div className="mx-auto flex w-full max-w-[320px] flex-col gap-2 pb-1">
      <span className="text-[12px] text-muted-foreground">Fraud checks: latency vs accuracy</span>
      {OPTIONS.map((option) => (
        <div
          key={option.label}
          data-option={option.chosen ? "chosen" : "other"}
          className="relative flex flex-col gap-1.5 rounded-[10px] border border-border bg-popover px-3 py-2.5"
        >
          <span data-chosen-ring className="pointer-events-none absolute -inset-px rounded-[10px] border border-primary opacity-0" />
          <div className="flex items-center justify-between gap-2">
            <span className="truncate text-[12.5px] text-foreground">{option.label}</span>
            {option.chosen && (
              <span data-chosen-badge className="shrink-0 rounded-full bg-primary px-2 py-[1px] text-[10.5px] font-medium text-primary-foreground opacity-0">
                Chosen
              </span>
            )}
          </div>
          <Meter label="Latency" value={option.latency} />
          <Meter label="Accuracy" value={option.accuracy} />
        </div>
      ))}
    </div>
  );
}

export function DecisionCard({ className }: { className?: string }) {
  return (
    <BentoCard
      className={className}
      title="Trade-offs you can explain"
      description="There is rarely one way to build a system. Weigh the options, record the decision and defend it in review."
      illustration={<Illustration />}
      buildTimeline={(tl, q) => {
        q("[data-meter]").forEach((meter, i) => {
          const value = Number((meter as HTMLElement).dataset.value);
          tl.to(meter, { scaleX: value, duration: 0.5, ease: "power3.out" }, i * 0.06);
        });
        tl.to(q('[data-option="other"]'), { opacity: 0.45, duration: 0.3 }, 0.75)
          .to(q("[data-chosen-ring]"), { opacity: 1, duration: 0.3 }, 0.75)
          .fromTo(q("[data-chosen-badge]"), { opacity: 0, scale: 0.9 }, { opacity: 1, scale: 1, duration: 0.25, ease: "power3.out" }, 0.85);
      }}
    />
  );
}

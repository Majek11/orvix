"use client";

import { BentoCard, type StoryBuilder } from "./BentoCard";

function DiffLine({ n, sign, children, attr }: { n: number; sign?: "+" | "-"; children: React.ReactNode; attr?: Record<string, string> }) {
  const tone =
    sign === "+"
      ? "bg-[rgba(52,199,123,0.08)] text-[#B7F0CF]"
      : sign === "-"
        ? "text-[var(--bento-paper)]"
        : "text-[var(--bento-mist)]";
  return (
    <div {...attr} className={`relative flex items-center gap-3 px-3 py-[3px] font-mono text-[12px] leading-5 ${tone}`}>
      <span className="w-5 shrink-0 text-right text-[11px] text-[var(--bento-mist)]">{n}</span>
      <span className="w-2 shrink-0 text-[var(--bento-mist)]">{sign ?? ""}</span>
      <span className="truncate">{children}</span>
    </div>
  );
}

/** The diff illustration; shared by the landing bento and the auth brand panel. */
export function ReviewIllustration() {
  return (
    <div className="mx-auto w-full max-w-[560px] overflow-hidden rounded-[12px] border border-[var(--bento-rule)] bg-[var(--bento-raised)] shadow-[0_18px_40px_-18px_rgba(0,0,0,0.7)]">
      {/* File header + verdict */}
      <div className="flex items-center justify-between border-b border-[var(--bento-rule)] px-3 py-2.5">
        <span className="font-mono text-[12px] text-[var(--bento-paper)]">payments/charge.ts</span>
        <span className="relative h-[22px] w-[132px]">
          <span
            data-verdict-pending
            className="absolute right-0 rounded-full border border-[rgba(245,165,36,0.35)] bg-[rgba(245,165,36,0.1)] px-2.5 py-[3px] text-[11px] font-medium text-[var(--bento-alert)]"
          >
            Changes requested
          </span>
          <span
            data-verdict-ok
            className="absolute right-0 rounded-full border border-[rgba(52,199,123,0.35)] bg-[rgba(52,199,123,0.1)] px-2.5 py-[3px] text-[11px] font-medium text-[var(--bento-ok)] opacity-0"
          >
            Approved
          </span>
        </span>
      </div>

      <div className="py-2">
        <DiffLine n={40}>{"export async function charge(req: ChargeRequest) {"}</DiffLine>
        <DiffLine n={41} sign="-" attr={{ "data-old-line": "" }}>
          {"  const res = await retry(() => charge(req))"}
          <span data-strike className="pointer-events-none absolute left-[52px] right-3 top-1/2 h-px origin-left scale-x-0 bg-[#F28B82]" />
        </DiffLine>

        <div data-reveal className="h-0 overflow-hidden">
        {/* Review comment */}
        <div data-comment className="mx-3 my-1.5 flex gap-2.5 rounded-[8px] border border-[var(--bento-rule)] bg-[var(--bento-panel)] p-2.5 opacity-0">
          <span className="grid size-5 shrink-0 place-items-center rounded-full bg-[var(--bento-signal)] text-[10px] font-semibold text-white">R</span>
          <p className="text-[12px] leading-[1.45] text-[var(--bento-paper)]">
            Retrying a charge without an idempotency key can bill the customer twice.
          </p>
        </div>

        <div data-new-line className="opacity-0">
          <DiffLine n={41} sign="+">
            {"  const res = await retry(() => charge(req, { idempotencyKey }))"}
          </DiffLine>
        </div>
        </div>
        <DiffLine n={42}>{"  return res"}</DiffLine>
      </div>
    </div>
  );
}

/** Comment lands on the line, the fix replaces it, the verdict flips to Approved. */
export const reviewStory: StoryBuilder = (tl, q) => {
  tl.fromTo(q("[data-reveal]"), { height: 0 }, { height: "auto", duration: 0.45, ease: "power3.out" }, 0)
    .fromTo(q("[data-comment]"), { opacity: 0, y: -6 }, { opacity: 1, y: 0, duration: 0.4, ease: "power3.out" }, 0.1)
    .to(q("[data-strike]"), { scaleX: 1, duration: 0.35, ease: "power2.inOut" }, 0.7)
    .to(q("[data-old-line]"), { color: "#8b93a1", duration: 0.3 }, 0.75)
    .fromTo(q("[data-new-line]"), { opacity: 0, y: -4 }, { opacity: 1, y: 0, duration: 0.35, ease: "power3.out" }, 0.95)
    .to(q("[data-verdict-pending]"), { opacity: 0, y: -4, duration: 0.2 }, 1.35)
    .fromTo(q("[data-verdict-ok]"), { opacity: 0, y: 4 }, { opacity: 1, y: 0, duration: 0.3, ease: "power3.out" }, 1.4);
};

export function ReviewCard({ className }: { className?: string }) {
  return (
    <BentoCard
      className={className}
      title="Feedback on the line that matters"
      description="Submit your solution and learn to judge code beyond whether it simply works: specific comments, a clear verdict and another round when it needs one."
      illustration={<ReviewIllustration />}
      buildTimeline={reviewStory}
    />
  );
}

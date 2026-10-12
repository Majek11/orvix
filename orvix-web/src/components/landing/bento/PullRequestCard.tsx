"use client";

import { Check, GitPullRequest } from "lucide-react";
import { cn } from "@/lib/utils";
import { BentoCard, type StoryBuilder } from "./BentoCard";

const CHECKS = ["Build", "Tests", "Review"];

/** The pull request with its checks; shared by the landing bento and the auth brand panel. */
export function PullRequestIllustration({ className }: { className?: string }) {
  return (
    <div className={cn("mx-auto w-full max-w-[320px] overflow-hidden rounded-[12px] border border-border bg-popover", className)}>
      <div className="flex items-start gap-2.5 border-b border-border px-3.5 py-3">
        <GitPullRequest className="mt-0.5 size-4 shrink-0 text-success" />
        <div className="flex min-w-0 flex-col">
          <span className="truncate text-[13px] text-foreground">Add idempotency keys to charges</span>
          <span className="font-mono text-[11px] text-muted-foreground">you/payments-api · feat/idempotency</span>
        </div>
      </div>
      <ul className="flex flex-col py-1.5">
        {CHECKS.map((check) => (
          <li key={check} data-check className="flex items-center gap-2.5 px-3.5 py-1.5">
            <span className="relative grid size-4 place-items-center">
              <span data-pending className="absolute size-3.5 rounded-full border border-dashed border-muted-foreground/60" />
              <span data-done className="absolute grid size-4 place-items-center rounded-full bg-success opacity-0">
                <Check className="size-2.5 text-[#121418]" strokeWidth={3.5} />
              </span>
            </span>
            <span className="text-[12.5px] text-foreground">{check}</span>
          </li>
        ))}
      </ul>
      <div className="border-t border-border px-3.5 py-2.5">
        <span className="relative block h-[22px]">
          <span data-waiting className="absolute left-0 text-[12px] text-muted-foreground">Waiting on checks</span>
          <span data-ready className="absolute left-0 rounded-full bg-success-soft px-2.5 py-[3px] text-[11.5px] font-medium text-success-foreground opacity-0">
            Ready to merge
          </span>
        </span>
      </div>
    </div>
  );
}

/** Build, tests and review tick through, then the PR is ready to merge. */
export const pullRequestStory: StoryBuilder = (tl, q) => {
  const pending = q("[data-pending]");
  const done = q("[data-done]");
  done.forEach((icon, i) => {
    const at = 0.15 + i * 0.35;
    tl.to(pending[i], { opacity: 0, duration: 0.15 }, at).fromTo(icon, { opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1, duration: 0.25, ease: "back.out(2)" }, at);
  });
  tl.to(q("[data-waiting]"), { opacity: 0, duration: 0.15 }, 1.25).fromTo(q("[data-ready]"), { opacity: 0, y: 4 }, { opacity: 1, y: 0, duration: 0.3, ease: "power3.out" }, 1.3);
};

export function PullRequestCard({ className }: { className?: string }) {
  return (
    <BentoCard
      className={className}
      title="Real pull requests on GitHub"
      description="Connect GitHub and submit work through your own repository, with checks and review."
      illustration={<PullRequestIllustration />}
      buildTimeline={pullRequestStory}
    />
  );
}

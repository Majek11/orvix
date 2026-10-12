"use client";

import { useRef } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import type { StoryBuilder } from "@/components/landing/bento/BentoCard";
import { PullRequestIllustration, pullRequestStory } from "@/components/landing/bento/PullRequestCard";
import { ReviewIllustration, reviewStory } from "@/components/landing/bento/ReviewCard";

if (typeof window !== "undefined") {
  gsap.registerPlugin(useGSAP);
}

const STORIES: Record<"review" | "github", { caption: string; illustration: React.ReactNode; build: StoryBuilder }> = {
  review: { caption: "A review on Orvix", illustration: <ReviewIllustration />, build: reviewStory },
  github: { caption: "Your pull request, checked and reviewed", illustration: <PullRequestIllustration className="max-w-none" />, build: pullRequestStory },
};

/**
 * The brand-panel story on account pages. One orchestrated moment: it plays once shortly after
 * the page loads and rests on its finished state; hovering replays it. Never loops, so it doesn't
 * compete with the form. Reduced motion shows the finished state.
 */
export default function PanelStory({ kind }: { kind: "review" | "github" }) {
  const root = useRef<HTMLDivElement>(null);
  const story = STORIES[kind];

  useGSAP(
    () => {
      const el = root.current;
      if (!el) return;
      const q = gsap.utils.selector(el);
      const mm = gsap.matchMedia();

      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const tl = gsap.timeline({ paused: true, delay: 0 });
        story.build(tl, q);
        const start = gsap.delayedCall(0.6, () => tl.play());
        const replay = () => {
          if (!tl.isActive()) tl.restart();
        };
        el.addEventListener("pointerenter", replay);
        return () => {
          start.kill();
          el.removeEventListener("pointerenter", replay);
        };
      });

      mm.add("(prefers-reduced-motion: reduce)", () => {
        const tl = gsap.timeline({ paused: true });
        story.build(tl, q);
        tl.progress(1);
      });
    },
    { scope: root }
  );

  return (
    <div ref={root} className="orvix-bento flex flex-col gap-3" aria-hidden="true">
      <span className="type-small text-muted-foreground">{story.caption}</span>
      {story.illustration}
    </div>
  );
}

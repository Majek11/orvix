"use client";

import { useRef, type ReactNode } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { ScrollTrigger } from "gsap/ScrollTrigger";

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger, useGSAP);
}

export type Select = (selector: string) => Element[];
/** Adds a card's story to a paused timeline. `q` selects only inside the card. */
export type StoryBuilder = (tl: gsap.core.Timeline, q: Select) => void;

interface BentoCardProps {
  title: string;
  description: string;
  /** The animated product illustration shown above the copy. */
  illustration: ReactNode;
  /** Adds the story to a paused timeline. `q` selects only inside this card. */
  buildTimeline: StoryBuilder;
  className?: string;
}

/**
 * A bento feature card whose illustration explains the feature when engaged:
 * - mouse hover plays the story forward, leaving reverses it (faster);
 * - touch devices play it once when the card scrolls into view;
 * - reduced motion shows the finished state without movement.
 */
export function BentoCard({ title, description, illustration, buildTimeline, className = "" }: BentoCardProps) {
  const root = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const el = root.current;
      if (!el) return;
      const q = gsap.utils.selector(el);
      const mm = gsap.matchMedia();

      mm.add("(prefers-reduced-motion: no-preference) and (hover: hover) and (pointer: fine)", () => {
        const tl = gsap.timeline({ paused: true });
        buildTimeline(tl, q);
        const enter = () => tl.timeScale(1).play();
        const leave = () => tl.timeScale(2.2).reverse();
        el.addEventListener("pointerenter", enter);
        el.addEventListener("pointerleave", leave);
        el.addEventListener("focusin", enter);
        el.addEventListener("focusout", leave);
        return () => {
          el.removeEventListener("pointerenter", enter);
          el.removeEventListener("pointerleave", leave);
          el.removeEventListener("focusin", enter);
          el.removeEventListener("focusout", leave);
        };
      });

      mm.add("(prefers-reduced-motion: no-preference) and (hover: none)", () => {
        const tl = gsap.timeline({ paused: true });
        buildTimeline(tl, q);
        ScrollTrigger.create({ trigger: el, start: "top 70%", once: true, onEnter: () => tl.play() });
      });

      mm.add("(prefers-reduced-motion: reduce)", () => {
        const tl = gsap.timeline({ paused: true });
        buildTimeline(tl, q);
        tl.progress(1);
      });
    },
    { scope: root }
  );

  return (
    <div
      ref={root}
      tabIndex={0}
      className={`bento-card group relative flex flex-col overflow-hidden rounded-[20px] border outline-none focus-visible:ring-2 focus-visible:ring-[var(--bento-signal)] ${className}`}
    >
      <div className="relative flex-1 px-6 pt-6" aria-hidden="true">
        {illustration}
      </div>
      <div className="relative px-6 pb-6 pt-5">
        <h3 className="text-[15px] font-semibold tracking-[-0.01em] text-[var(--bento-paper)]">{title}</h3>
        <p className="mt-1.5 max-w-[46ch] text-sm leading-relaxed text-[var(--bento-mist)]">{description}</p>
      </div>
    </div>
  );
}

"use client";

import dynamic from "next/dynamic";
import { useSyncExternalStore } from "react";

// Loaded only where the brand panel is visible (lg and up), so phones never download the
// animation code and the form stays the fastest thing on the page.
const PanelStory = dynamic(() => import("./auth-stories/PanelStory"), { ssr: false });

const QUERY = "(min-width: 1024px)";

function subscribe(onChange: () => void) {
  const mql = window.matchMedia(QUERY);
  mql.addEventListener("change", onChange);
  return () => mql.removeEventListener("change", onChange);
}

export function AuthPanelStory({ kind }: { kind: "review" | "github" }) {
  const wide = useSyncExternalStore(subscribe, () => window.matchMedia(QUERY).matches, () => false);
  return wide ? <PanelStory kind={kind} /> : null;
}

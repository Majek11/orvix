"use client";

import { useEffect, useRef } from "react";
import { Track } from "livekit-client";

/** Renders a LiveKit video track into a <video> element (attach on mount, detach on unmount). */
export function TrackVideo({
  track,
  mirror = false,
  className = "",
  contain = false,
}: {
  track: Track | undefined;
  mirror?: boolean;
  className?: string;
  contain?: boolean;
}) {
  const ref = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!track || !el) return;
    track.attach(el);
    return () => {
      track.detach(el);
    };
  }, [track]);

  if (!track) return null;
  return (
    <video
      ref={ref}
      autoPlay
      playsInline
      muted
      className={`w-full h-full ${contain ? "object-contain" : "object-cover"} ${mirror ? "-scale-x-100" : ""} ${className}`}
    />
  );
}

/** Plays a remote audio track. Output device can be changed with setSinkId where supported. */
export function TrackAudio({ track, sinkId }: { track: Track | undefined; sinkId?: string }) {
  const ref = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!track || !el) return;
    track.attach(el);
    return () => {
      track.detach(el);
    };
  }, [track]);

  useEffect(() => {
    const el = ref.current as (HTMLAudioElement & { setSinkId?: (id: string) => Promise<void> }) | null;
    if (el && sinkId && typeof el.setSinkId === "function") {
      el.setSinkId(sinkId).catch(() => {
        // Unsupported output device; keep the default.
      });
    }
  }, [sinkId, track]);

  if (!track) return null;
  return <audio ref={ref} autoPlay className="hidden" />;
}

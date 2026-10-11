"use client";

import { FloatingReaction } from "../types";

interface ReactionOverlayProps {
  reactions: FloatingReaction[];
  senderId: "LOCAL" | "REMOTE";
}

export default function ReactionOverlay({ reactions, senderId }: ReactionOverlayProps) {
  const filtered = reactions.filter((r) => r.senderId === senderId);
  if (filtered.length === 0) return null;

  return (
    <>
      {filtered.map((r) => (
        <div
          key={r.id}
          className="absolute bottom-12 text-3xl pointer-events-none z-20 select-none"
          style={{
            left: `${r.tileX}%`,
            animation: "floatUp 2.5s ease-out forwards",
          }}
          aria-hidden="true"
        >
          {r.emoji}
        </div>
      ))}
    </>
  );
}

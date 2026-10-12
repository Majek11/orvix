"use client";

import { FileText, MessageSquare, SearchCheck, User } from "lucide-react";
import { BentoCard } from "./BentoCard";

const SHARED = [
  { icon: FileText, label: "Your postmortem" },
  { icon: SearchCheck, label: "Review: action items need owners" },
  { icon: MessageSquare, label: "Your question: what do I fix first?" },
];

function Person({ label }: { label: string }) {
  return (
    <div className="flex flex-col items-center gap-1.5">
      <span className="grid size-10 place-items-center rounded-full border border-border bg-popover">
        <User className="size-4 text-muted-foreground" />
      </span>
      <span className="text-[11px] text-muted-foreground">{label}</span>
    </div>
  );
}

function Illustration() {
  return (
    <div className="mx-auto flex w-full max-w-[320px] flex-col gap-3">
      <div className="flex items-start justify-center gap-3">
        <Person label="You" />
        <span className="mt-5 h-px w-16 border-t border-dashed border-muted-foreground/50" />
        <Person label="Mentor" />
      </div>
      <div className="flex flex-col gap-1.5 rounded-[10px] border border-border bg-popover p-2.5">
        <span className="px-1 text-[11px] text-muted-foreground">Shared before the call</span>
        {SHARED.map(({ icon: Icon, label }) => (
          <div key={label} data-shared className="flex items-center gap-2 rounded-md px-1 py-1 text-muted-foreground">
            <Icon className="size-3.5 shrink-0 text-link" />
            <span className="truncate text-[12px]">{label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function MentorCard({ className }: { className?: string }) {
  return (
    <BentoCard
      className={className}
      title="Mentors for the hard parts"
      description="Bring your questions and your code to an experienced engineer who has already read your work."
      illustration={<Illustration />}
      buildTimeline={(tl, q) => {
        q("[data-shared]").forEach((row, i) => {
          tl.fromTo(row, { color: "#8b93a1", x: -4 }, { color: "#e8ebf0", x: 0, duration: 0.35, ease: "power3.out" }, 0.1 + i * 0.25);
        });
      }}
    />
  );
}

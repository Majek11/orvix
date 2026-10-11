import { ReactNode } from "react";
import Image from "next/image";

/**
 * A polished "browser-chrome" frame used to present product surfaces on the marketing page.
 * These are real, styled UI built from tokens/Tailwind — not live screenshots — so the landing
 * page looks intentional and never depends on the app being deployed or seeded.
 */
export function ProductFrame({
  title = "app.orvix.dev",
  children,
  className = "",
}: {
  title?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-[0_30px_80px_-20px_rgba(38,109,240,0.30)] ring-1 ring-black/5 ${className}`}
    >
      <div className="flex items-center gap-2 border-b border-gray-100 bg-gray-50/80 px-4 py-3">
        <span className="h-3 w-3 rounded-full bg-[#FF5F57]" />
        <span className="h-3 w-3 rounded-full bg-[#FEBC2E]" />
        <span className="h-3 w-3 rounded-full bg-[#28C840]" />
        <div className="ml-3 hidden flex-1 sm:block">
          <div className="mx-auto w-fit rounded-md bg-white px-3 py-1 text-[11px] font-medium text-gray-400 ring-1 ring-gray-200">
            {title}
          </div>
        </div>
      </div>
      <div className="bg-white">{children}</div>
    </div>
  );
}

/** A stylised engineering-review surface (mirrors the real review engine: dimensions + decision). */
export function ReviewSurface() {
  const dims = [
    { name: "Architecture", state: "Satisfied", tone: "text-emerald-600 bg-emerald-50 ring-emerald-100" },
    { name: "Error handling", state: "Needs work", tone: "text-amber-600 bg-amber-50 ring-amber-100" },
    { name: "Trade-offs", state: "Satisfied", tone: "text-emerald-600 bg-emerald-50 ring-emerald-100" },
  ];
  return (
    <div className="grid grid-cols-1 gap-0 sm:grid-cols-[1.1fr_0.9fr]">
      <div className="border-b border-gray-100 p-5 sm:border-b-0 sm:border-r">
        <div className="mb-1 text-[11px] font-bold uppercase tracking-widest text-[#266DF0]">Sprint 03 · PayFlow</div>
        <div className="mb-4 text-lg font-semibold tracking-tight text-gray-900">Retry-safe payment processing</div>
        <div className="space-y-2.5 font-mono text-[11px] leading-relaxed text-gray-500">
          <div className="rounded-lg bg-gray-50 p-3 ring-1 ring-gray-100">
            <span className="text-gray-400">// idempotency key prevents double-charge</span>
            <br />
            <span className="text-gray-700">processPayment(ref, amount)</span>
          </div>
          <div className="rounded-lg bg-gray-50 p-3 ring-1 ring-gray-100">
            <span className="text-gray-400">// exponential backoff on provider timeout</span>
            <br />
            <span className="text-gray-700">retry(withBackoff, maxAttempts: 5)</span>
          </div>
        </div>
      </div>
      <div className="p-5">
        <div className="mb-3 text-[11px] font-bold uppercase tracking-widest text-gray-400">Review</div>
        <div className="space-y-2">
          {dims.map((d) => (
            <div key={d.name} className="flex items-center justify-between rounded-lg border border-gray-100 px-3 py-2">
              <span className="text-sm font-medium text-gray-700">{d.name}</span>
              <span className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ring-1 ${d.tone}`}>
                {d.state}
              </span>
            </div>
          ))}
        </div>
        <div className="mt-4 rounded-xl bg-[#266DF0]/5 p-4 ring-1 ring-[#266DF0]/10">
          <div className="text-[11px] font-bold uppercase tracking-widest text-[#266DF0]">Mentor note</div>
          <p className="mt-1 text-sm leading-relaxed text-gray-600">
            Strong idempotency design. Scope the retry to transient failures only.
          </p>
        </div>
      </div>
    </div>
  );
}

/** A stylised Orvix Meet surface (participant tiles + host controls). */
export function MeetSurface() {
  return (
    <div className="p-4">
      <div className="grid grid-cols-2 gap-3">
        <div className="relative aspect-video overflow-hidden rounded-xl bg-gray-900">
          <Image src="/avatars/mentor.jpg" alt="Mentor on the call" fill unoptimized className="object-cover" />
          <span className="absolute bottom-2 left-2 rounded-md bg-black/50 px-2 py-0.5 text-[10px] font-medium text-white">
            Sarah · Mentor
          </span>
        </div>
        <div className="relative aspect-video overflow-hidden rounded-xl bg-gray-900">
          <Image src="/avatars/engineer.jpg" alt="You on the call" fill unoptimized className="object-cover" />
          <span className="absolute bottom-2 left-2 rounded-md bg-black/40 px-2 py-0.5 text-[10px] font-medium text-white">
            You · Engineer
          </span>
        </div>
      </div>
      <div className="mt-3 flex items-center justify-center gap-2">
        {["Mic", "Cam", "Share", "Chat"].map((c) => (
          <span key={c} className="rounded-lg bg-gray-100 px-3 py-1.5 text-[11px] font-semibold text-gray-600">
            {c}
          </span>
        ))}
        <span className="rounded-lg bg-red-500 px-3 py-1.5 text-[11px] font-semibold text-white">Leave</span>
      </div>
    </div>
  );
}

/** A stylised journey/progression surface. */
export function JourneySurface() {
  const steps = ["Company", "Track", "Sprint", "Experience", "Review", "Mentorship"];
  return (
    <div className="p-5">
      <div className="mb-4 flex items-center justify-between">
        <div className="text-sm font-semibold tracking-tight text-gray-900">Your engineering journey</div>
        <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-emerald-600 ring-1 ring-emerald-100">
          On track
        </span>
      </div>
      <div className="space-y-2">
        {steps.map((s, i) => (
          <div key={s} className="flex items-center gap-3">
            <span
              className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${
                i < 4 ? "bg-[#266DF0] text-white" : "bg-gray-100 text-gray-400"
              }`}
            >
              {i < 4 ? "✓" : i + 1}
            </span>
            <div className={`h-2 flex-1 rounded-full ${i < 4 ? "bg-[#266DF0]/20" : "bg-gray-100"}`}>
              <div className={`h-2 rounded-full bg-[#266DF0] ${i < 3 ? "w-full" : i === 3 ? "w-1/2" : "w-0"}`} />
            </div>
            <span className="w-24 text-right text-xs font-medium text-gray-500">{s}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

import { MarketingNav } from "@/components/landing/MarketingNav";
import { MarketingFooter } from "@/components/landing/MarketingFooter";

const PHASES = [
  {
    phase: "Phase 01",
    title: "System fundamentals",
    body: "Master the primitives — database scaling, caching strategies, and API contract design — through scenarios where a monolith is fracturing under load.",
  },
  {
    phase: "Phase 02",
    title: "Event-driven architecture",
    body: "Move from synchronous to asynchronous communication. Resolve deadlocks, design message queues, and handle eventual consistency across distributed services.",
  },
  {
    phase: "Phase 03",
    title: "Incident response",
    body: "High-pressure mitigation. The database is locked, memory is leaking, latency is spiking — diagnose and stop the bleeding under a clock.",
  },
];

export default function ProgramPage() {
  return (
    <div className="flex min-h-screen flex-col bg-white font-sans text-gray-900 selection:bg-[#266DF0] selection:text-white">
      <MarketingNav active="/program" />

      <main className="flex-1">
        <section className="mx-auto max-w-5xl px-6 py-24 md:px-10 md:py-32">
          <span className="inline-flex items-center gap-2 rounded-full border border-[#266DF0]/20 bg-[#266DF0]/5 px-3 py-1 text-xs font-semibold text-[#266DF0]">
            The program
          </span>
          <h1 className="mt-6 text-4xl font-semibold leading-[1.05] tracking-tight sm:text-5xl lg:text-6xl">
            The curriculum
          </h1>
          <p className="mt-6 max-w-2xl text-lg leading-relaxed text-gray-600">
            This isn&apos;t a bootcamp. It&apos;s a rigorous simulation environment designed to move you from executing
            tasks to designing resilient architectures.
          </p>
        </section>

        <section className="border-t border-gray-100 bg-gray-50/60">
          <div className="mx-auto max-w-5xl space-y-6 px-6 py-24 md:px-10">
            {PHASES.map((p, i) => (
              <div
                key={p.phase}
                className="flex flex-col gap-6 rounded-3xl border border-gray-100 bg-white p-8 md:flex-row md:p-10"
              >
                <div className="md:w-1/3">
                  <h3
                    className={`text-xs font-bold uppercase tracking-widest ${i === 0 ? "text-[#266DF0]" : "text-gray-400"}`}
                  >
                    {p.phase}
                  </h3>
                  <h2 className="mt-2 text-2xl font-semibold tracking-tight">{p.title}</h2>
                </div>
                <p className="text-lg leading-relaxed text-gray-600 md:w-2/3">{p.body}</p>
              </div>
            ))}
          </div>
        </section>
      </main>

      <MarketingFooter />
    </div>
  );
}

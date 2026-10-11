import { MarketingNav } from "@/components/landing/MarketingNav";
import { MarketingFooter } from "@/components/landing/MarketingFooter";

export default function AboutPage() {
  return (
    <div className="flex min-h-screen flex-col bg-white font-sans text-gray-900 selection:bg-[#266DF0] selection:text-white">
      <MarketingNav active="/about" />

      <main className="flex-1">
        <section className="mx-auto max-w-4xl px-6 py-24 text-center md:px-10 md:py-32">
          <span className="inline-flex items-center gap-2 rounded-full border border-[#266DF0]/20 bg-[#266DF0]/5 px-3 py-1 text-xs font-semibold text-[#266DF0]">
            About Orvix
          </span>
          <h1 className="mt-6 text-4xl font-semibold leading-[1.05] tracking-tight sm:text-5xl lg:text-6xl">
            Engineering is intent.
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-gray-600">
            We built Orvix because the gap between a mid-level engineer and a staff engineer isn&apos;t syntax
            knowledge — it&apos;s architectural intuition.
          </p>
        </section>

        <section className="mx-auto max-w-4xl px-6 pb-24 md:px-10">
          <div className="rounded-3xl border border-gray-100 bg-gray-50/60 p-8 md:p-12">
            <h2 className="mb-8 text-3xl font-semibold tracking-tight">Our philosophy</h2>
            <div className="space-y-6 text-lg leading-relaxed text-gray-700">
              <p>
                Most platforms teach you how to write code. They give you a blank editor, a failing unit test, and tell
                you to make the green light appear. That&apos;s great for learning languages, but terrible for learning
                engineering.
              </p>
              <p>
                Real engineering is messy. It&apos;s a Postgres database locking because an upstream service is retrying
                too aggressively. It&apos;s deciding between scaling a monolith or breaking off a microservice when your
                team is only three people.
              </p>
              <p className="border-l-4 border-[#266DF0] py-2 pl-6 text-xl font-medium text-gray-900">
                We focus purely on the unwritten rules, trade-offs, and mental models of senior engineering.
              </p>
            </div>
          </div>
        </section>
      </main>

      <MarketingFooter />
    </div>
  );
}

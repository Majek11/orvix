import Link from "next/link";
import { MarketingNav } from "@/components/landing/MarketingNav";
import { MarketingFooter } from "@/components/landing/MarketingFooter";

const PLANS = [
  {
    name: "Standard",
    price: "$29",
    blurb: "For individual engineers levelling up their system-design skills.",
    features: ["Access to core scenarios", "Staff-engineer model solutions", "Personal reflection dashboard"],
    cta: "Get started",
    featured: false,
  },
  {
    name: "Team",
    price: "$99",
    blurb: "For engineering teams standardising their architectural decision-making.",
    features: ["Everything in Standard", "Team discussions & syncs", "Custom internal scenarios"],
    cta: "Start free trial",
    featured: true,
  },
];

export default function PricingPage() {
  return (
    <div className="flex min-h-screen flex-col bg-white font-sans text-gray-900 selection:bg-[#266DF0] selection:text-white">
      <MarketingNav active="/pricing" />

      <main className="mx-auto w-full max-w-7xl flex-1 px-6 py-24 md:px-10">
        <div className="mb-16 text-center">
          <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">Simple pricing</h1>
          <p className="mx-auto mt-5 max-w-lg text-lg text-gray-600">
            Invest in your architectural intuition. No hidden fees.
          </p>
        </div>

        <div className="mx-auto grid max-w-4xl grid-cols-1 gap-8 md:grid-cols-2">
          {PLANS.map((p) => (
            <div
              key={p.name}
              className={`relative rounded-3xl bg-white p-8 md:p-10 ${
                p.featured
                  ? "border-2 border-[#266DF0] shadow-[0_20px_50px_-15px_rgba(38,109,240,0.25)]"
                  : "border border-gray-200"
              }`}
            >
              {p.featured && (
                <div className="absolute right-8 top-0 -translate-y-1/2 rounded-full bg-[#266DF0] px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-white">
                  Most popular
                </div>
              )}
              <h3 className={`text-xs font-bold uppercase tracking-widest ${p.featured ? "text-[#266DF0]" : "text-gray-500"}`}>
                {p.name}
              </h3>
              <div className="mt-2 text-5xl font-semibold tracking-tight">
                {p.price}
                <span className="text-xl font-normal text-gray-400">/mo</span>
              </div>
              <p className="mt-4 leading-relaxed text-gray-600">{p.blurb}</p>
              <ul className="mt-8 space-y-3 text-sm font-medium text-gray-700">
                {p.features.map((f) => (
                  <li key={f} className="flex items-center gap-3">
                    <span className={`h-1.5 w-1.5 rounded-full ${p.featured ? "bg-[#266DF0]" : "bg-gray-400"}`} />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
              <Link
                href="/signup"
                className={`mt-10 block rounded-full py-3.5 text-center text-sm font-semibold transition-colors ${
                  p.featured
                    ? "bg-[#266DF0] text-white hover:bg-blue-700"
                    : "border border-gray-200 bg-gray-50 text-gray-900 hover:bg-gray-100"
                }`}
              >
                {p.cta}
              </Link>
            </div>
          ))}
        </div>
      </main>

      <MarketingFooter />
    </div>
  );
}

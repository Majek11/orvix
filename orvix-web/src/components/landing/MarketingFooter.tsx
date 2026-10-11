import Link from "next/link";
import { MARKETING_NAV } from "./marketing-links";

/** Shared marketing-site footer. */
export function MarketingFooter() {
  return (
    <footer className="border-t border-gray-100 bg-white">
      <div className="mx-auto flex max-w-7xl flex-col justify-between gap-12 px-6 py-16 md:flex-row md:px-10">
        <div className="max-w-xs">
          <div className="text-2xl font-bold tracking-tight text-gray-900">
            <span className="text-[#266DF0]">//</span> Orvix
          </div>
          <p className="mt-3 text-sm text-gray-500">Where engineers learn to think — not just type.</p>
        </div>
        <div className="flex gap-16 text-sm">
          <div className="flex flex-col gap-3">
            <span className="text-xs font-bold uppercase tracking-widest text-gray-400">Product</span>
            {MARKETING_NAV.map((n) => (
              <Link key={n.href} href={n.href} className="text-gray-600 transition-colors hover:text-gray-900">
                {n.label}
              </Link>
            ))}
          </div>
          <div className="flex flex-col gap-3">
            <span className="text-xs font-bold uppercase tracking-widest text-gray-400">Account</span>
            <Link href="/login" className="text-gray-600 transition-colors hover:text-gray-900">
              Log in
            </Link>
            <Link href="/signup" className="text-gray-600 transition-colors hover:text-gray-900">
              Get started
            </Link>
          </div>
        </div>
      </div>
      <div className="border-t border-gray-100">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-6 text-xs font-medium text-gray-400 md:px-10">
          <span>© 2026 Orvix Inc.</span>
          <span>Built for engineers.</span>
        </div>
      </div>
    </footer>
  );
}

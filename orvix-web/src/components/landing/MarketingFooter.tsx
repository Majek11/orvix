import Link from "next/link";

const COLUMNS = [
  {
    title: "Explore",
    links: [
      { href: "/program", label: "How it works" },
      { href: "/pricing", label: "Pricing" },
    ],
  },
  {
    title: "Company",
    links: [
      { href: "/about", label: "About" },
      { href: "/careers", label: "Careers" },
      { href: "/contact", label: "Contact" },
    ],
  },
  {
    title: "Legal",
    links: [
      { href: "/privacy", label: "Privacy" },
      { href: "/terms", label: "Terms" },
    ],
  },
  {
    title: "Your journey",
    links: [
      { href: "/login", label: "Log in" },
      { href: "/signup", label: "Start your journey" },
    ],
  },
];

/** Shared marketing-site footer, rendered in graphite so every page ends on a dark band. */
export function MarketingFooter() {
  return (
    <footer className="dark border-t border-border bg-background text-foreground">
      <div className="mx-auto flex max-w-[1160px] flex-col justify-between gap-12 px-4 py-16 sm:px-8 md:flex-row">
        <div className="flex max-w-sm flex-col gap-3">
          <div className="text-lg font-semibold tracking-tight">
            <span className="text-primary">{"//"}</span> Orvix
          </div>
          <p className="type-body text-foreground">Engineering is more than writing code.</p>
          <p className="type-small text-muted-foreground">A platform for learning, practising and growing as a backend engineer.</p>
        </div>
        <div className="grid grid-cols-2 gap-x-16 gap-y-10 sm:grid-cols-4">
          {COLUMNS.map((column) => (
            <div key={column.title} className="flex flex-col gap-3">
              <span className="type-label">{column.title}</span>
              {column.links.map((link) => (
                <Link key={link.href} href={link.href} className="type-small text-muted-foreground transition-colors hover:text-foreground">
                  {link.label}
                </Link>
              ))}
            </div>
          ))}
        </div>
      </div>
      <div className="border-t border-border">
        <div className="type-small mx-auto max-w-[1160px] px-4 py-6 text-muted-foreground sm:px-8">
          © 2026 Orvix. Built for the next generation of engineers.
        </div>
      </div>
    </footer>
  );
}

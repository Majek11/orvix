"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const KINDS = [
  { href: "/admin/content/companies", label: "Companies", match: (p: string) => p.startsWith("/admin/content/companies") },
  { href: "/admin/content", label: "Sprint tickets", match: (p: string) => p === "/admin/content" },
  { href: "/admin/content/scenarios", label: "Scenarios", match: (p: string) => p.startsWith("/admin/content/scenarios") },
  { href: "/admin/content/incidents", label: "Incidents", match: (p: string) => p.startsWith("/admin/content/incidents") },
  { href: "/admin/content/decisions", label: "Decisions", match: (p: string) => p.startsWith("/admin/content/decisions") },
];

/** Switches between the kinds of content the editor manages. */
export function ContentTabs() {
  const pathname = usePathname() ?? "";
  return (
    <nav aria-label="Kind of content" className="flex gap-6 border-b">
      {KINDS.map((k) => {
        const active = k.match(pathname);
        return (
          <Link
            key={k.href}
            href={k.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "-mb-px border-b-2 pb-2.5 text-sm font-medium transition-colors",
              active ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"
            )}
          >
            {k.label}
          </Link>
        );
      })}
    </nav>
  );
}

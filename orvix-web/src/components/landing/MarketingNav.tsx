"use client";

import Link from "next/link";
import { useState } from "react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { MARKETING_NAV } from "./marketing-links";

/** Shared marketing-site top navigation, so every public page stays visually in sync. */
export function MarketingNav({ active }: { active?: string }) {
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-50 border-b bg-background/80 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1160px] items-center justify-between px-4 py-3.5 sm:px-8">
        <Link href="/" className="text-lg font-semibold tracking-tight text-foreground">
          <span className="text-primary">{"//"}</span> Orvix
        </Link>
        <nav className="hidden items-center gap-8 text-sm md:flex">
          {MARKETING_NAV.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              className={
                active === n.href
                  ? "font-medium text-foreground"
                  : "text-muted-foreground transition-colors hover:text-foreground"
              }
            >
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="hidden items-center gap-2 md:flex">
          <Link href="/login" className={cn(buttonVariants({ variant: "ghost" }))}>
            Log in
          </Link>
          <Link href="/signup" className={cn(buttonVariants())}>
            Get started
          </Link>
        </div>
        <button
          onClick={() => setOpen((v) => !v)}
          className="rounded-lg p-2 text-foreground md:hidden"
          aria-label="Toggle navigation menu"
          aria-expanded={open}
        >
          <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d={open ? "M6 18L18 6M6 6l12 12" : "M4 6h16M4 12h16M4 18h16"}
            />
          </svg>
        </button>
      </div>

      {open && (
        <div className="border-t bg-background md:hidden">
          <div className="flex flex-col gap-1 px-4 py-4">
            {MARKETING_NAV.map((n) => (
              <Link
                key={n.href}
                href={n.href}
                onClick={() => setOpen(false)}
                className="rounded-lg px-3 py-2.5 text-sm text-foreground hover:bg-muted"
              >
                {n.label}
              </Link>
            ))}
            <Link href="/login" onClick={() => setOpen(false)} className="rounded-lg px-3 py-2.5 text-sm text-foreground hover:bg-muted">
              Log in
            </Link>
            <Link href="/signup" onClick={() => setOpen(false)} className={cn(buttonVariants({ size: "lg" }), "mt-2")}>
              Get started
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}

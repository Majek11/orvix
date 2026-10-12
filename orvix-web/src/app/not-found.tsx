import type { Metadata } from "next";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { MarketingFooter } from "@/components/landing/MarketingFooter";
import { MarketingNav } from "@/components/landing/MarketingNav";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Page not found",
  robots: { index: false, follow: true },
};

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <MarketingNav />
      <main id="main" className="mx-auto flex w-full max-w-[1160px] flex-1 flex-col justify-center px-4 py-24 sm:px-8">
        <p className="type-code text-muted-foreground">404</p>
        <h1 className="type-display mt-4 max-w-[14ch]">This page doesn&apos;t exist</h1>
        <p className="type-lead mt-6 max-w-[52ch] text-muted-foreground">
          The link may be broken, or the page may have moved. Here are some places to pick up from.
        </p>
        <div className="mt-10 flex flex-wrap gap-3">
          <Link href="/" className={cn(buttonVariants({ size: "lg" }))}>
            Go to the homepage
          </Link>
          <Link href="/today" className={cn(buttonVariants({ size: "lg", variant: "outline" }))}>
            Open Today
          </Link>
          <Link href="/contact" className={cn(buttonVariants({ size: "lg", variant: "ghost" }))}>
            Contact us
          </Link>
        </div>
      </main>
      <MarketingFooter />
    </div>
  );
}

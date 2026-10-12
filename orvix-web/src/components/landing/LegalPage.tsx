import type { ReactNode } from "react";
import { MarketingFooter } from "@/components/landing/MarketingFooter";
import { MarketingNav } from "@/components/landing/MarketingNav";

/** Long-form page (privacy, terms): readable measure, numbered sections, last-updated line. */
export function LegalPage({ title, updated, intro, children }: { title: string; updated: string; intro: ReactNode; children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground selection:bg-primary selection:text-primary-foreground">
      <MarketingNav />
      <main id="main" className="mx-auto w-full max-w-[1160px] flex-1 px-4 py-20 sm:px-8 md:py-28">
        <div className="flex max-w-[68ch] flex-col gap-4">
          <h1 className="type-h1">{title}</h1>
          <p className="type-small text-muted-foreground">Last updated {updated}</p>
          <div className="type-lead text-muted-foreground">{intro}</div>
        </div>
        <div className="mt-12 flex max-w-[68ch] flex-col gap-10">{children}</div>
      </main>
      <MarketingFooter />
    </div>
  );
}

export function LegalSection({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="flex scroll-mt-20 flex-col gap-3">
      <h2 className="type-h2">{title}</h2>
      <div className="type-body flex flex-col gap-3 text-foreground [&_a]:text-link [&_a]:underline [&_a]:underline-offset-4 [&_li]:ml-5 [&_li]:list-disc [&_ul]:flex [&_ul]:flex-col [&_ul]:gap-1.5">
        {children}
      </div>
    </section>
  );
}

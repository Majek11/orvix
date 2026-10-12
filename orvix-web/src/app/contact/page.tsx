import type { Metadata } from "next";
import { Briefcase, LifeBuoy, Mail, ShieldCheck, UserRoundCog } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { MarketingFooter } from "@/components/landing/MarketingFooter";
import { MarketingNav } from "@/components/landing/MarketingNav";
import { SITE, mailto } from "@/lib/site-config";

export const metadata: Metadata = {
  title: "Contact",
  description: "Get help with Orvix, make a privacy request, report a security issue or ask about working with us.",
  alternates: { canonical: "/contact" },
};

const TOPICS: { icon: LucideIcon; title: string; body: string; subject: string }[] = [
  { icon: LifeBuoy, title: "Help with your account", body: "Trouble signing in, a bug, or a question about how something works.", subject: "Support" },
  { icon: UserRoundCog, title: "Privacy and your data", body: "Get a copy of your data, correct it, or delete your account. Email from the address on your account.", subject: "Privacy request" },
  { icon: ShieldCheck, title: "Report a security issue", body: "Found a vulnerability? Tell us privately so we can fix it before it's misused.", subject: "Security report" },
  { icon: Briefcase, title: "Work with us", body: "Engineering, writing scenarios, reviewing, mentoring or partnerships.", subject: "Working with Orvix" },
];

export default function ContactPage() {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground selection:bg-primary selection:text-primary-foreground">
      <MarketingNav />
      <main id="main" className="mx-auto w-full max-w-[1160px] flex-1 px-4 pb-24 pt-20 sm:px-8 md:pt-28">
        <h1 className="type-display max-w-[14ch]">Get in touch</h1>
        <p className="type-lead mt-8 max-w-[56ch] text-muted-foreground">
          One inbox, read by the team. Email{" "}
          <a href={mailto("Hello")} className="text-link underline underline-offset-4">{SITE.contactEmail}</a>{" "}
          and we&apos;ll reply as soon as we can, usually within two working days.
        </p>

        <ul className="mt-14 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {TOPICS.map(({ icon: Icon, title, body, subject }) => (
            <li key={title}>
              <a
                href={mailto(subject)}
                className="group flex h-full flex-col gap-3 rounded-xl border bg-card p-6 shadow-xs transition-[border-color,box-shadow] duration-150 ease-snappy hover:border-primary/40 hover:shadow-sm"
              >
                <span className="grid size-10 place-items-center rounded-lg bg-accent text-accent-foreground">
                  <Icon className="size-5" />
                </span>
                <span className="type-h3">{title}</span>
                <span className="type-body text-muted-foreground">{body}</span>
                <span className="type-small mt-auto flex items-center gap-1.5 text-link group-hover:underline">
                  <Mail className="size-3.5" />
                  Email about this
                </span>
              </a>
            </li>
          ))}
        </ul>
      </main>
      <MarketingFooter />
    </div>
  );
}

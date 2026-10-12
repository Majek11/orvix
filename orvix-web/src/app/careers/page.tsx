import type { Metadata } from "next";
import { ArrowUpRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { MarketingFooter } from "@/components/landing/MarketingFooter";
import { MarketingNav } from "@/components/landing/MarketingNav";
import { cn } from "@/lib/utils";
import { SITE, mailto } from "@/lib/site-config";

export const metadata: Metadata = {
  title: "Careers",
  description:
    "Help engineers learn how real engineering teams work. Orvix is looking for founding engineers, scenario authors, reviewers, mentors and a community lead.",
  alternates: { canonical: "/careers" },
};

// Open roles. Keep them honest: no invented salaries, locations or perks; the details are
// discussed with each person.
const ROLES = [
  {
    title: "Founding engineer",
    kind: "Engineering",
    summary:
      "Build the platform end to end: Java and Spring Boot on the backend, Next.js and TypeScript on the frontend, and the systems that power incidents, reviews and progression.",
    youll: ["Ship features learners use every day, from design to production", "Shape the architecture and engineering culture while it's still small", "Turn feedback from engineers into product decisions"],
  },
  {
    title: "Scenario author",
    kind: "Content",
    summary:
      "Write the challenges engineers learn from: realistic incidents, architecture decisions and assignments, each with a clear brief, constraints and a review rubric.",
    youll: ["Turn hard-won production experience into scenarios others can learn from", "Define what a strong answer looks like so reviews are consistent", "Work part-time or by contract, alongside your day job"],
  },
  {
    title: "Reviewer or mentor",
    kind: "Community",
    summary:
      "Give engineers the feedback tutorials can't: review submissions against a rubric, or mentor learners one to one on design, trade-offs and career growth.",
    youll: ["Review work on your own schedule", "Help engineers see what senior judgment looks like", "Shape how Orvix teaches, as one of the first experts on the platform"],
  },
  {
    title: "Community and partnerships lead",
    kind: "Growth",
    summary:
      "Grow the Orvix community and build partnerships with universities, bootcamps and engineering teams that want a better path for their engineers.",
    youll: ["Bring the first cohorts of engineers to Orvix", "Build relationships with schools, bootcamps and companies", "Run events, content and programmes that help people grow"],
  },
];

export default function CareersPage() {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground selection:bg-primary selection:text-primary-foreground">
      <MarketingNav />
      <main id="main" className="flex-1">
        <section className="mx-auto w-full max-w-[1160px] px-4 pb-16 pt-20 sm:px-8 md:pt-28">
          <h1 className="type-display max-w-[14ch]">Help engineers learn how real teams work</h1>
          <p className="type-lead mt-8 max-w-[58ch] text-muted-foreground">
            Orvix is early and small. The people who join now will shape how thousands of engineers learn to design
            systems, handle incidents and make decisions they can defend.
          </p>
        </section>

        <section className="mx-auto w-full max-w-[1160px] px-4 pb-24 sm:px-8 md:pb-32" aria-labelledby="roles">
          <h2 id="roles" className="type-h2">Open roles</h2>
          <ul className="mt-8 flex flex-col">
            {ROLES.map((role) => (
              <li key={role.title} className="grid grid-cols-1 gap-6 border-t py-10 md:grid-cols-[300px_1fr] md:gap-12">
                <div className="flex flex-col items-start gap-3">
                  <Badge variant="secondary">{role.kind}</Badge>
                  <h3 className="type-h2">{role.title}</h3>
                </div>
                <div className="flex max-w-[64ch] flex-col gap-5">
                  <p className="type-body text-muted-foreground">{role.summary}</p>
                  <ul className="type-body flex flex-col gap-1.5">
                    {role.youll.map((item) => (
                      <li key={item} className="flex gap-2.5">
                        <span className="mt-2.5 size-1.5 shrink-0 rounded-full bg-primary" />
                        {item}
                      </li>
                    ))}
                  </ul>
                  <a href={mailto(`Application: ${role.title}`)} className={cn(buttonVariants({ variant: "outline" }), "w-fit")}>
                    Apply by email
                    <ArrowUpRight data-icon="inline-end" />
                  </a>
                </div>
              </li>
            ))}
          </ul>

          <div className="mt-6 flex flex-col gap-4 rounded-2xl border bg-surface p-8 md:flex-row md:items-center md:justify-between">
            <div className="flex max-w-[56ch] flex-col gap-2">
              <h3 className="type-h3">Don&apos;t see your role?</h3>
              <p className="type-body text-muted-foreground">
                Tell us what you&apos;d bring. Include a link to your work, GitHub or LinkedIn, and a few lines on why Orvix.
              </p>
            </div>
            <a href={mailto("Working with Orvix")} className={cn(buttonVariants({ size: "lg" }), "shrink-0")}>
              Email {SITE.contactEmail}
            </a>
          </div>
        </section>
      </main>
      <MarketingFooter />
    </div>
  );
}

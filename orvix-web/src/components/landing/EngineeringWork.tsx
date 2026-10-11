import { CompanyMapCard } from "./bento/CompanyMapCard";
import { DecisionCard } from "./bento/DecisionCard";
import { IncidentCard } from "./bento/IncidentCard";
import { MentorCard } from "./bento/MentorCard";
import { PullRequestCard } from "./bento/PullRequestCard";
import { RadarCard } from "./bento/RadarCard";
import { ReviewCard } from "./bento/ReviewCard";

const PRACTICE_AREAS = [
  "API design and backend architecture",
  "Databases, data modelling and transactions",
  "Authentication and application security",
  "Distributed systems and reliability",
  "Performance, caching and scalability",
  "Testing, code quality and maintainability",
  "System design and engineering trade-offs",
];

/**
 * Graphite band: the product, shown through the work. Desktop layout (3 columns, 12 cells):
 *   Review (2)        | Incident (tall)
 *   Decision | Radar  | Incident
 *   Systems map (2)   | Pull request
 *   Mentor | Practice areas (2)
 */
export function EngineeringWork() {
  return (
    <section id="product" className="dark orvix-bento scroll-mt-16">
      <div className="mx-auto max-w-[1160px] px-4 py-24 sm:px-8 md:py-32">
        <h2 className="type-h1 max-w-[18ch] text-foreground">Learn through engineering, not just exercises</h2>
        <p className="type-lead mt-4 max-w-[56ch] text-muted-foreground">
          Challenges inspired by the systems, decisions and constraints backend teams deal with, set inside simulated
          companies in fintech, media and e-commerce.
        </p>

        <div className="mt-14 grid grid-cols-1 gap-3 md:grid-cols-3">
          <ReviewCard className="md:col-span-2" />
          <IncidentCard className="md:row-span-2" />
          <DecisionCard />
          <RadarCard />
          <CompanyMapCard className="md:col-span-2" />
          <PullRequestCard />
          <MentorCard />
          <div className="bento-card flex flex-col gap-6 rounded-[20px] border p-8 md:col-span-2">
            <div className="flex flex-col gap-2">
              <h3 className="type-h2 text-foreground">What you&apos;ll practise</h3>
              <p className="type-body max-w-[52ch] text-muted-foreground">
                The goal isn&apos;t to memorise every answer. It&apos;s to learn how to reason through unfamiliar problems.
              </p>
            </div>
            <ul className="flex flex-wrap gap-2">
              {PRACTICE_AREAS.map((area) => (
                <li key={area} className="type-small rounded-full border border-border bg-popover px-3 py-1.5 text-foreground">
                  {area}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}

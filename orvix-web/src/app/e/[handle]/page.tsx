import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowUpRight, CheckCircle2, GitPullRequest, Scale, ShieldCheck, Siren } from "lucide-react";
import { MarketingNav } from "@/components/landing/MarketingNav";
import { MarketingFooter } from "@/components/landing/MarketingFooter";
import { CompanyMark } from "@/components/company/CompanyMark";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { apiBaseUrl } from "@/lib/server/session";
import { cn } from "@/lib/utils";

interface PublicRecord {
  handle: string;
  displayName: string;
  headline: string | null;
  bio: string | null;
  memberSince: string;
  githubUrl: string | null;
  company: { name: string; brandColor: string | null; role: string | null } | null;
  stats: { ticketsFinished: number; incidentsResolved: number; decisionsAccepted: number; scenariosAnswered: number };
  tickets: {
    title: string;
    companyName: string;
    brandColor: string | null;
    difficulty: string | null;
    pullRequestUrl: string | null;
    verdict: string | null;
    reviewerNote: string | null;
    finishedAt: string | null;
  }[];
  incidents: { title: string; companyName: string; severity: string; resolvedAt: string | null }[];
  decisions: { title: string; scenarioTitle: string; companyName: string | null; acceptedAt: string | null }[];
  strengths: { name: string; level: string | null }[];
}

/** Opt-in and private by default: never cached, so switching the record off takes effect immediately. */
async function load(handle: string): Promise<PublicRecord | null> {
  const res = await fetch(`${apiBaseUrl()}/public/engineers/${encodeURIComponent(handle)}`, { cache: "no-store" });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Public record unavailable (${res.status})`);
  return res.json();
}

const human = (v: string | null | undefined) => (v ? v.replace(/_/g, " ").toLowerCase().replace(/^\w/, (c) => c.toUpperCase()) : "");
const month = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("en-GB", { month: "short", year: "numeric" }) : "");
const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");

export async function generateMetadata({ params }: { params: Promise<{ handle: string }> }): Promise<Metadata> {
  const { handle } = await params;
  const r = await load(handle).catch(() => null);
  if (!r) return { title: "Engineering record · Orvix", robots: { index: false } };
  const title = `${r.displayName} · Engineering record · Orvix`;
  const description =
    r.headline ??
    `${r.stats.ticketsFinished} tickets shipped, ${r.stats.incidentsResolved} incidents resolved and ${r.stats.decisionsAccepted} decisions accepted, verified by Orvix.`;
  return {
    title,
    description,
    alternates: { canonical: `/e/${r.handle}` },
    openGraph: { title, description, url: `/e/${r.handle}`, type: "profile" },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default async function PublicRecordPage({ params }: { params: Promise<{ handle: string }> }) {
  const { handle } = await params;
  const r = await load(handle);
  if (!r) notFound();

  const firstName = r.displayName.split(" ")[0];
  const hasWork = r.tickets.length + r.incidents.length + r.decisions.length > 0;

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <MarketingNav />
      <main id="main" className="mx-auto flex w-full max-w-[960px] flex-1 flex-col gap-12 px-4 py-14 sm:px-8">
        {/* Who */}
        <header className="flex flex-col gap-5 sm:flex-row sm:items-start">
          <span className="grid size-16 shrink-0 place-items-center rounded-2xl bg-primary text-xl font-semibold text-primary-foreground" aria-hidden="true">
            {initials(r.displayName)}
          </span>
          <div className="flex min-w-0 flex-1 flex-col gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="type-h1">{r.displayName}</h1>
              <Badge variant="success" className="gap-1">
                <ShieldCheck className="size-3.5" />
                Verified by Orvix
              </Badge>
            </div>
            {r.headline && <p className="type-lead text-foreground">{r.headline}</p>}
            <div className="type-small flex flex-wrap items-center gap-x-4 gap-y-2 text-muted-foreground">
              {r.company && (
                <span className="inline-flex items-center gap-2">
                  <CompanyMark name={r.company.name} color={r.company.brandColor} size="sm" />
                  {r.company.role ? `${r.company.role} at ${r.company.name}` : r.company.name}
                </span>
              )}
              <span>On Orvix since {month(r.memberSince)}</span>
              {r.githubUrl && (
                <a href={r.githubUrl} target="_blank" rel="noreferrer me" className="inline-flex items-center gap-1 text-link hover:underline">
                  GitHub <ArrowUpRight className="size-3.5" />
                </a>
              )}
            </div>
            {r.bio && <p className="type-body max-w-[65ch] whitespace-pre-wrap text-muted-foreground">{r.bio}</p>}
          </div>
        </header>

        {/* Numbers */}
        <section aria-label="Verified work" className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { label: "Tickets shipped", value: r.stats.ticketsFinished },
            { label: "Incidents resolved", value: r.stats.incidentsResolved },
            { label: "Decisions accepted", value: r.stats.decisionsAccepted },
            { label: "Scenarios answered", value: r.stats.scenariosAnswered },
          ].map((s) => (
            <div key={s.label} className="flex flex-col gap-1 rounded-xl border bg-card p-4">
              <span className="text-3xl font-semibold tracking-tight tabular-nums">{s.value}</span>
              <span className="type-small text-muted-foreground">{s.label}</span>
            </div>
          ))}
        </section>

        {!hasWork && (
          <p className="type-body rounded-xl border bg-card p-6 text-muted-foreground">
            {firstName}&apos;s record is just beginning. Shipped tickets, resolved incidents and accepted decisions appear here as they are verified.
          </p>
        )}

        {r.tickets.length > 0 && (
          <section className="flex flex-col gap-4">
            <h2 className="type-h2 flex items-center gap-2">
              <GitPullRequest className="size-5 text-muted-foreground" /> Shipped tickets
            </h2>
            <ul className="flex flex-col gap-3">
              {r.tickets.map((t) => (
                <li key={`${t.title}-${t.finishedAt}`} className="flex flex-col gap-3 rounded-xl border bg-card p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex min-w-0 items-start gap-3">
                      <CompanyMark name={t.companyName} color={t.brandColor} size="sm" />
                      <div className="flex min-w-0 flex-col">
                        <span className="font-medium">{t.title}</span>
                        <span className="type-small text-muted-foreground">
                          {[t.companyName, human(t.difficulty), month(t.finishedAt)].filter(Boolean).join(" · ")}
                        </span>
                      </div>
                    </div>
                    {t.pullRequestUrl && (
                      <a href={t.pullRequestUrl} target="_blank" rel="noreferrer" className={cn(buttonVariants({ variant: "outline", size: "sm" }))}>
                        Pull request <ArrowUpRight data-icon="inline-end" />
                      </a>
                    )}
                  </div>
                  {(t.verdict || t.reviewerNote) && (
                    <figure className="flex flex-col gap-1 border-l-2 border-success pl-3">
                      {t.reviewerNote && <blockquote className="type-small text-foreground">&ldquo;{t.reviewerNote}&rdquo;</blockquote>}
                      <figcaption className="type-small inline-flex items-center gap-1 text-muted-foreground">
                        <CheckCircle2 className="size-3.5 text-success" />
                        {t.verdict === "APPROVED" ? "Approved by an Orvix reviewer" : "Reviewed and merged"}
                      </figcaption>
                    </figure>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}

        {(r.incidents.length > 0 || r.decisions.length > 0) && (
          <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
            {r.incidents.length > 0 && (
              <section className="flex flex-col gap-4">
                <h2 className="type-h3 flex items-center gap-2">
                  <Siren className="size-4 text-muted-foreground" /> Incidents resolved
                </h2>
                <ul className="flex flex-col divide-y rounded-xl border bg-card">
                  {r.incidents.map((i) => (
                    <li key={`${i.title}-${i.resolvedAt}`} className="flex items-start justify-between gap-3 px-4 py-3">
                      <span className="flex min-w-0 flex-col">
                        <span className="type-small font-medium">{i.title}</span>
                        <span className="type-small text-muted-foreground">{[i.companyName, month(i.resolvedAt)].filter(Boolean).join(" · ")}</span>
                      </span>
                      <Badge variant="outline">{human(i.severity)}</Badge>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {r.decisions.length > 0 && (
              <section className="flex flex-col gap-4">
                <h2 className="type-h3 flex items-center gap-2">
                  <Scale className="size-4 text-muted-foreground" /> Decisions accepted
                </h2>
                <ul className="flex flex-col divide-y rounded-xl border bg-card">
                  {r.decisions.map((d) => (
                    <li key={`${d.title}-${d.acceptedAt}`} className="flex flex-col px-4 py-3">
                      <span className="type-small font-medium">{d.title}</span>
                      <span className="type-small text-muted-foreground">
                        {[d.scenarioTitle, d.companyName, month(d.acceptedAt)].filter(Boolean).join(" · ")}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        )}

        {r.strengths.length > 0 && (
          <section className="flex flex-col gap-3">
            <h2 className="type-h3">Demonstrated strengths</h2>
            <div className="flex flex-wrap gap-2">
              {r.strengths.map((s) => (
                <Badge key={s.name} variant="secondary">
                  {s.name}
                  {s.level ? ` · ${human(s.level)}` : ""}
                </Badge>
              ))}
            </div>
          </section>
        )}

        <p className="type-small max-w-[70ch] text-muted-foreground">
          Every item on this page was recorded by Orvix from reviewed pull requests, resolved incidents and accepted decision records. The
          companies are fictional practice environments; the code and the reviews are real.
        </p>
      </main>

      {/* Pages end dark: closing band, then the footer. */}
      <section className="dark border-t border-border bg-background text-foreground">
        <div className="mx-auto flex max-w-[960px] flex-col items-start gap-4 px-4 py-14 sm:px-8">
          <h2 className="type-h2 max-w-[24ch]">Build an engineering record like {firstName}&apos;s</h2>
          <p className="type-body max-w-[52ch] text-muted-foreground">
            Work on real tickets inside fictional companies, get reviewed on how you think, and show the work.
          </p>
          <Link href="/signup" className={buttonVariants({ size: "lg" })}>
            Start free
          </Link>
        </div>
      </section>
      <MarketingFooter />
    </div>
  );
}

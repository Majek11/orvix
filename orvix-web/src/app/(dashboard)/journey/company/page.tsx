"use client";

import { useEffect, useState } from "react";
import { fetchWithAuth } from "@/lib/api";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowRight, Building2, ChevronRight, ShieldAlert } from "lucide-react";
import { PageBody, PageHeader } from "@/components/app/PageHeader";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/Skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CompanyMark, companyFacts, type CompanyBrand } from "@/components/company/CompanyMark";
import { cn } from "@/lib/utils";

interface CompanyHome {
  id: string;
  name: string;
  industry: string;
  description: string;
  brand?: CompanyBrand;
  mission: string;
  engineeringCulture: string;
  technicalPhilosophy: string;
  myTeam: {
    id: string;
    name: string;
    description: string;
    responsibilities: string;
    currentInitiative: string;
  } | null;
  activeInitiatives: {
    id: string;
    title: string;
    description: string;
    status: string;
  }[];
  engineeringConstraints: string[];
  history: {
    title: string;
    description: string;
    eventDate: string;
  }[];
}

/** "IN_PROGRESS" → "In progress". */
function humanize(value: string) {
  const text = value.replace(/_/g, " ").toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

const QUICK_LINKS = [
  { href: "/journey/company/product", label: "Products" },
  { href: "/journey/company/architecture", label: "Architecture" },
  { href: "/journey/company/team", label: "Team" },
];

export default function CompanyHomePage() {
  const [data, setData] = useState<CompanyHome | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const router = useRouter();

  useEffect(() => {
    fetchWithAuth("/company")
      .then((res) => {
        setData(res);
        setLoading(false);
      })
      .catch((err) => {
        if (err.message?.includes("token") || err.message?.includes("401")) {
          router.push("/login");
        } else {
          setError(err.message || "Failed to load company");
          setLoading(false);
        }
      });
  }, [router]);

  if (loading) {
    return (
      <PageBody>
        <div className="flex flex-col gap-3 border-b pb-6">
          <Skeleton className="h-7 w-48" />
          <Skeleton className="h-4 w-full max-w-xl" />
        </div>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <Skeleton className="h-48 w-full rounded-xl lg:col-span-2" />
          <Skeleton className="h-48 w-full rounded-xl" />
        </div>
      </PageBody>
    );
  }

  if (error || !data) {
    return (
      <PageBody>
        <PageHeader title="Company" description="The simulated company you work in." />
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Building2 />
            </EmptyMedia>
            <EmptyTitle>You haven&apos;t joined a company yet</EmptyTitle>
            <EmptyDescription>
              {error && error !== "Company not found" ? error : "Join one of the simulated companies to see its teams, products and systems."}
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Link href="/journey/catalog" className={cn(buttonVariants())}>
              Browse tracks
            </Link>
          </EmptyContent>
        </Empty>
      </PageBody>
    );
  }

  return (
    <PageBody>
      <header className="flex flex-col gap-4 border-b pb-6 sm:flex-row sm:items-start">
        <CompanyMark name={data.name} color={data.brand?.brandColor} size="lg" />
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="type-h1">{data.name}</h1>
            <Badge variant="secondary">{data.industry}</Badge>
          </div>
          {data.brand?.tagline && <p className="type-lead text-foreground">{data.brand.tagline}</p>}
          <p className="type-body max-w-[70ch] text-muted-foreground">{data.description}</p>
          {companyFacts(data.brand) && <p className="type-small text-muted-foreground">{companyFacts(data.brand)}</p>}
        </div>
      </header>

      {data.mission && (
        <blockquote className="type-lead max-w-[64ch] border-l-2 border-primary pl-5 text-foreground">
          {data.mission}
        </blockquote>
      )}

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
        <div className="flex flex-col gap-8 lg:col-span-2">
          {data.myTeam && (
            <section className="flex flex-col gap-3">
              <h2 className="type-h3">Your team</h2>
              <Card>
                <CardHeader>
                  <CardTitle>{data.myTeam.name}</CardTitle>
                  <CardDescription>{data.myTeam.description}</CardDescription>
                </CardHeader>
                <CardContent className="flex flex-col gap-4">
                  {data.myTeam.currentInitiative && (
                    <div className="flex flex-wrap items-center gap-2 rounded-lg bg-accent px-3 py-2">
                      <span className="size-2 shrink-0 rounded-full bg-success" />
                      <span className="type-label text-accent-foreground">Current initiative</span>
                      <span className="type-small text-foreground">{data.myTeam.currentInitiative}</span>
                    </div>
                  )}
                  {data.myTeam.responsibilities && (
                    <div className="flex flex-col gap-1">
                      <span className="type-label">Responsibilities</span>
                      <p className="type-body text-muted-foreground">{data.myTeam.responsibilities}</p>
                    </div>
                  )}
                  <Link href="/journey/company/team" className={cn(buttonVariants({ variant: "outline", size: "sm" }), "self-start")}>
                    View team
                    <ArrowRight data-icon="inline-end" />
                  </Link>
                </CardContent>
              </Card>
            </section>
          )}

          {data.activeInitiatives.length > 0 && (
            <section className="flex flex-col gap-3">
              <h2 className="type-h3">Active initiatives</h2>
              <div className="flex flex-col gap-3">
                {data.activeInitiatives.map((init) => (
                  <Card key={init.id}>
                    <CardHeader>
                      <CardTitle>{init.title}</CardTitle>
                      <CardDescription>{init.description}</CardDescription>
                    </CardHeader>
                    <CardContent>
                      <Badge variant="success">{humanize(init.status)}</Badge>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </section>
          )}

          {data.engineeringConstraints.length > 0 && (
            <section className="flex flex-col gap-3">
              <h2 className="type-h3">Engineering constraints</h2>
              <div className="flex flex-col gap-3 rounded-xl border bg-alert-soft p-5">
                <span className="type-label flex items-center gap-2 text-alert-foreground">
                  <ShieldAlert className="size-4" />
                  Rules every engineer here follows
                </span>
                <ul className="flex flex-col gap-2">
                  {data.engineeringConstraints.map((c, i) => (
                    <li key={i} className="type-body flex items-start gap-2.5 text-foreground">
                      <span className="mt-2 size-1.5 shrink-0 rounded-full bg-alert" />
                      <span>{c}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          )}
        </div>

        <div className="flex flex-col gap-8">
          {data.brand && (data.brand.customers || data.brand.techStack.length > 0 || data.brand.values.length > 0) && (
            <section className="flex flex-col gap-4 rounded-xl border bg-card p-5">
              <h2 className="type-h3">At a glance</h2>
              {data.brand.customers && (
                <div className="flex flex-col gap-1">
                  <span className="type-label">Who it serves</span>
                  <p className="type-small text-muted-foreground">{data.brand.customers}</p>
                </div>
              )}
              {data.brand.techStack.length > 0 && (
                <div className="flex flex-col gap-2">
                  <span className="type-label">Stack</span>
                  <div className="flex flex-wrap gap-1">
                    {data.brand.techStack.map((t) => (
                      <Badge key={t} variant="outline" className="font-mono text-[11px]">
                        {t}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}
              {data.brand.values.length > 0 && (
                <div className="flex flex-col gap-2">
                  <span className="type-label">How we work</span>
                  <ul className="flex flex-col gap-1.5">
                    {data.brand.values.map((v) => (
                      <li key={v} className="type-small flex items-start gap-2">
                        <span className="mt-1.5 size-1.5 shrink-0 rounded-full" style={{ backgroundColor: data.brand?.brandColor ?? undefined }} />
                        {v}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </section>
          )}
          <section className="flex flex-col gap-3">
            <h2 className="type-h3">Workspace</h2>
            <Link href="/journey/workspace" className={cn(buttonVariants({ size: "lg" }), "w-full justify-between")}>
              Open your assignment
              <ArrowRight data-icon="inline-end" />
            </Link>
            <div className="flex flex-col divide-y rounded-xl border bg-card">
              {QUICK_LINKS.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className="type-small flex items-center justify-between px-4 py-3 text-foreground transition-colors hover:bg-muted"
                >
                  {link.label}
                  <ChevronRight className="size-4 text-muted-foreground" />
                </Link>
              ))}
            </div>
          </section>

          <section className="flex flex-col gap-3">
            <h2 className="type-h3">Company context</h2>
            <Tabs defaultValue="overview">
              <TabsList className="w-full">
                <TabsTrigger value="overview">Overview</TabsTrigger>
                <TabsTrigger value="culture">Culture</TabsTrigger>
                <TabsTrigger value="history">History</TabsTrigger>
              </TabsList>
              <TabsContent value="overview" className="type-body pt-3 text-muted-foreground">
                {data.description}
              </TabsContent>
              <TabsContent value="culture" className="flex flex-col gap-4 pt-3">
                {data.engineeringCulture && (
                  <div className="flex flex-col gap-1">
                    <span className="type-label">Engineering culture</span>
                    <p className="type-body text-muted-foreground">{data.engineeringCulture}</p>
                  </div>
                )}
                {data.technicalPhilosophy && (
                  <div className="flex flex-col gap-1">
                    <span className="type-label">Technical philosophy</span>
                    <p className="type-body text-muted-foreground">{data.technicalPhilosophy}</p>
                  </div>
                )}
                {!data.engineeringCulture && !data.technicalPhilosophy && (
                  <p className="type-body text-muted-foreground">No culture notes recorded yet.</p>
                )}
              </TabsContent>
              <TabsContent value="history" className="flex flex-col gap-4 pt-3">
                {data.history.length === 0 ? (
                  <p className="type-body text-muted-foreground">No history recorded yet.</p>
                ) : (
                  data.history.map((h, i) => (
                    <div key={i} className="flex flex-col gap-0.5 border-l-2 pl-3">
                      <span className="type-small text-muted-foreground">{h.eventDate}</span>
                      <span className="type-label">{h.title}</span>
                      <p className="type-small text-muted-foreground">{h.description}</p>
                    </div>
                  ))
                )}
              </TabsContent>
            </Tabs>
          </section>
        </div>
      </div>
    </PageBody>
  );
}

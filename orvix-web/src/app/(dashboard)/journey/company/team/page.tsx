"use client";

import { useEffect, useState } from "react";
import { fetchWithAuth } from "@/lib/api";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, ChevronRight, Users } from "lucide-react";
import { PageBody, PageHeader } from "@/components/app/PageHeader";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/Skeleton";
import { cn } from "@/lib/utils";

interface TeamDetail {
  id: string;
  name: string;
  description: string;
  responsibilities: string;
  currentInitiative: string;
}

interface Initiative {
  id: string;
  title: string;
  description: string;
  status: string;
}

/** "IN_PROGRESS" → "In progress". */
function humanize(value: string) {
  const text = value.replace(/_/g, " ").toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export default function TeamPage() {
  const [team, setTeam] = useState<TeamDetail | null>(null);
  const [allTeams, setAllTeams] = useState<TeamDetail[]>([]);
  const [initiatives, setInitiatives] = useState<Initiative[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const router = useRouter();

  useEffect(() => {
    Promise.all([fetchWithAuth("/company/team"), fetchWithAuth("/company/teams"), fetchWithAuth("/company/initiatives")])
      .then(([myTeam, teams, inits]) => {
        setTeam(myTeam);
        setAllTeams(teams);
        setInitiatives(inits);
        setLoading(false);
      })
      .catch((err) => {
        if (err.message?.includes("401") || err.message?.includes("token")) {
          router.push("/login");
        } else {
          setError(err.message || "Failed to load team");
          setLoading(false);
        }
      });
  }, [router]);

  const backLink = (
    <Link href="/journey/company" className={cn(buttonVariants({ variant: "ghost", size: "sm" }))}>
      <ArrowLeft data-icon="inline-start" />
      Company
    </Link>
  );

  if (loading) {
    return (
      <PageBody>
        <div className="flex flex-col gap-3 border-b pb-6">
          <Skeleton className="h-7 w-48" />
          <Skeleton className="h-4 w-full max-w-xl" />
        </div>
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
          <Skeleton className="h-48 w-full rounded-xl lg:col-span-2" />
          <Skeleton className="h-48 w-full rounded-xl" />
        </div>
      </PageBody>
    );
  }

  if (error || !team) {
    return (
      <PageBody>
        <PageHeader title="Team" description="Your team inside the simulated company." actions={backLink} />
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Users />
            </EmptyMedia>
            <EmptyTitle>No team yet</EmptyTitle>
            <EmptyDescription>
              {error && error !== "Team not found" ? error : "You'll be placed on a team when you join a company."}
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

  const myInitiatives = initiatives.filter((i) => team.currentInitiative && i.title.includes(team.currentInitiative));

  return (
    <PageBody>
      <PageHeader title={team.name} description={team.description} actions={backLink} />

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
        <div className="flex flex-col gap-8 lg:col-span-2">
          {team.currentInitiative && (
            <div className="flex flex-wrap items-center gap-2 self-start rounded-lg bg-accent px-3 py-2">
              <span className="size-2 shrink-0 rounded-full bg-success" />
              <span className="type-label text-accent-foreground">Current initiative</span>
              <span className="type-small text-foreground">{team.currentInitiative}</span>
            </div>
          )}

          {team.responsibilities && (
            <section className="flex flex-col gap-3">
              <h2 className="type-h3">What this team owns</h2>
              <Card>
                <CardContent>
                  <p className="type-body text-foreground">{team.responsibilities}</p>
                </CardContent>
              </Card>
            </section>
          )}

          {myInitiatives.length > 0 && (
            <section className="flex flex-col gap-3">
              <h2 className="type-h3">Initiative detail</h2>
              {myInitiatives.map((init) => (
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
            </section>
          )}
        </div>

        <aside className="flex flex-col gap-6">
          <section className="flex flex-col gap-3">
            <h2 className="type-h3">All teams</h2>
            <ul className="flex flex-col gap-2">
              {allTeams.map((t) => {
                const mine = t.id === team.id;
                return (
                  <li
                    key={t.id}
                    className={cn("flex flex-col gap-0.5 rounded-xl border bg-card px-4 py-3", mine && "border-primary bg-accent")}
                  >
                    <span className="type-label flex items-center gap-2 text-foreground">
                      {t.name}
                      {mine && <Badge>Your team</Badge>}
                    </span>
                    {t.currentInitiative && <span className="type-small text-muted-foreground">{t.currentInitiative}</span>}
                  </li>
                );
              })}
            </ul>
          </section>

          <div className="flex flex-col divide-y rounded-xl border bg-card">
            <Link href="/journey/workspace" className="type-small flex items-center justify-between px-4 py-3 text-foreground transition-colors hover:bg-muted">
              Your assignment
              <ChevronRight className="size-4 text-muted-foreground" />
            </Link>
            <Link href="/journey/company/architecture" className="type-small flex items-center justify-between px-4 py-3 text-foreground transition-colors hover:bg-muted">
              Architecture
              <ChevronRight className="size-4 text-muted-foreground" />
            </Link>
          </div>
        </aside>
      </div>
    </PageBody>
  );
}

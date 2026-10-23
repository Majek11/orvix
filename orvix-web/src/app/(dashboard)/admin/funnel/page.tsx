"use client";

import { useEffect, useState } from "react";
import { PageBody, PageHeader } from "@/components/app/PageHeader";
import { AdminForbidden, AdminNav, StatTile } from "@/components/admin/AdminChrome";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/Skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ApiError, fetchWithAuth } from "@/lib/api";
import { cn } from "@/lib/utils";

interface Funnel {
  days: number;
  stages: { key: string; label: string; count: number }[];
  tickets: {
    id: string;
    title: string;
    companyName: string;
    sequence: number;
    started: number;
    withRepository: number;
    withPullRequest: number;
    finished: number;
    stalled: number;
  }[];
  activity: { scenarioAnswers: number; incidentsStarted: number; decisionsProposed: number };
}

const WINDOWS = [
  { value: "7", label: "7 days" },
  { value: "30", label: "30 days" },
  { value: "90", label: "90 days" },
  { value: "0", label: "All time" },
];

const pct = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : 0);

export default function AdminFunnelPage() {
  const [days, setDays] = useState("30");
  const [data, setData] = useState<Funnel | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchWithAuth<Funnel>(`/admin/funnel?days=${days}`)
      .then((d) => {
        if (cancelled) return;
        setData(d);
        setError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        if (err instanceof ApiError && err.status === 403) setForbidden(true);
        else setError(err instanceof Error ? err.message : "Couldn't load the funnel.");
      });
    return () => {
      cancelled = true;
    };
  }, [days]);

  const header = (
    <PageHeader
      title="Funnel"
      description="Where engineers who signed up in the chosen window got to, and which tickets lose them."
    />
  );
  if (forbidden) {
    return (
      <PageBody className="max-w-5xl">
        {header}
        <AdminForbidden />
      </PageBody>
    );
  }

  const top = data?.stages[0]?.count ?? 0;
  // The step that loses the most people, so the eye lands on what to fix first.
  const drops = (data?.stages ?? []).map((s, i, all) => (i === 0 ? 0 : all[i - 1].count - s.count));
  const worst = drops.length ? drops.indexOf(Math.max(...drops)) : -1;

  return (
    <PageBody className="max-w-5xl">
      {header}
      <AdminNav />

      <Tabs value={days} onValueChange={(v) => setDays(v as string)}>
        <TabsList aria-label="Sign-up window">
          {WINDOWS.map((w) => (
            <TabsTrigger key={w.value} value={w.value}>
              {w.label}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      {error && (
        <Alert variant="destructive">
          <AlertTitle>Something went wrong</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {!data ? (
        !error && <Skeleton className="h-96 w-full rounded-xl" />
      ) : (
        <>
          <Card>
            <CardHeader>
              <CardTitle>Engineers who signed up {data.days > 0 ? `in the last ${data.days} days` : "since launch"}</CardTitle>
              <CardDescription>
                Each bar is how many of them reached that step. Percentages are of everyone who signed up.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {top === 0 ? (
                <p className="type-small text-muted-foreground">Nobody signed up in this window.</p>
              ) : (
                <ol className="flex flex-col gap-3" aria-label="Funnel stages">
                  {data.stages.map((s, i) => {
                    const lost = drops[i];
                    const tip = `${s.label}: ${s.count} (${pct(s.count, top)}% of sign-ups)${i > 0 ? `, ${lost} lost at this step` : ""}`;
                    return (
                      <li key={s.key} className="grid grid-cols-[minmax(0,11rem)_1fr_16rem] items-center gap-3 max-sm:grid-cols-1 max-sm:gap-1">
                        <span className="type-small text-foreground">{s.label}</span>
                        <div className="group relative h-6" title={tip}>
                          <div className="absolute inset-y-0 left-0 right-0 rounded-sm bg-muted" aria-hidden="true" />
                          <div
                            className="absolute inset-y-0 left-0 rounded-r-[4px] bg-primary transition-[width] duration-500 group-hover:opacity-85"
                            style={{ width: `${Math.max(pct(s.count, top), s.count > 0 ? 1 : 0)}%` }}
                            aria-hidden="true"
                          />
                        </div>
                        {/* Fixed-width columns so counts, shares and drops line up across rows. */}
                        <span className="type-small flex items-center gap-2 tabular-nums">
                          <span className="w-10 text-right font-medium text-foreground">{s.count}</span>
                          <span className="w-10 text-right text-muted-foreground">{pct(s.count, top)}%</span>
                          <span className={cn("w-10 text-right text-muted-foreground", (i === 0 || lost === 0) && "invisible")}>−{lost}</span>
                          {i === worst && lost > 0 && <Badge variant="alert">Biggest drop-off</Badge>}
                        </span>
                      </li>
                    );
                  })}
                </ol>
              )}
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <StatTile label="Scenario answers" value={String(data.activity.scenarioAnswers)} note="Written answers submitted" />
            <StatTile label="Incidents started" value={String(data.activity.incidentsStarted)} note="Investigations opened" />
            <StatTile label="Decisions proposed" value={String(data.activity.decisionsProposed)} note="ADRs written" />
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Tickets</CardTitle>
              <CardDescription>
                For every ticket this cohort started: how far they got. Stalled means started over a week ago with no pull request.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {data.tickets.length === 0 ? (
                <p className="type-small text-muted-foreground">No tickets started yet.</p>
              ) : (
                <div className="rounded-xl border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Ticket</TableHead>
                        <TableHead className="text-right">Started</TableHead>
                        <TableHead className="text-right">Repository</TableHead>
                        <TableHead className="text-right">Pull request</TableHead>
                        <TableHead className="text-right">Finished</TableHead>
                        <TableHead className="text-right">Stalled</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {data.tickets.map((t) => (
                        <TableRow key={t.id}>
                          <TableCell>
                            <div className="flex flex-col">
                              <span className="font-medium text-foreground">{t.title}</span>
                              <span className="type-small text-muted-foreground">{t.companyName}</span>
                            </div>
                          </TableCell>
                          <TableCell className="text-right tabular-nums">{t.started}</TableCell>
                          <TableCell className="text-right tabular-nums text-muted-foreground">{t.withRepository}</TableCell>
                          <TableCell className="text-right tabular-nums text-muted-foreground">{t.withPullRequest}</TableCell>
                          <TableCell className="text-right tabular-nums">
                            {t.finished} <span className="text-muted-foreground">({pct(t.finished, t.started)}%)</span>
                          </TableCell>
                          <TableCell className="text-right tabular-nums">
                            {t.stalled > 0 ? <Badge variant="alert">{t.stalled}</Badge> : <span className="text-muted-foreground">0</span>}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </PageBody>
  );
}

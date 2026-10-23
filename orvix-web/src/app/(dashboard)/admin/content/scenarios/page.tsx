"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { FilePlus2, Plus, Search } from "lucide-react";
import { PageBody, PageHeader } from "@/components/app/PageHeader";
import { AdminForbidden, AdminNav, Pager } from "@/components/admin/AdminChrome";
import { ContentTabs } from "@/components/admin/content/ContentTabs";
import { PublicationBadge } from "@/components/admin/content/PublicationBadge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { buttonVariants } from "@/components/ui/button";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/Skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ApiError } from "@/lib/api";
import { formatDate, type Page } from "@/lib/adminApi";
import { scenarioApi, type ScenarioRow } from "@/lib/contentApi";

type PublicationFilter = "all" | "PUBLISHED" | "DRAFT" | "ARCHIVED";

export default function AdminScenariosPage() {
  const [q, setQ] = useState("");
  const [debouncedQ, setDebouncedQ] = useState("");
  const [publication, setPublication] = useState<PublicationFilter>("all");
  const [page, setPage] = useState(0);
  const [result, setResult] = useState<Page<ScenarioRow> | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQ(q.trim()), 250);
    return () => clearTimeout(t);
  }, [q]);

  useEffect(() => {
    let cancelled = false;
    scenarioApi
      .list({ q: debouncedQ, publication: publication === "all" ? undefined : publication, page })
      .then((r) => {
        if (cancelled) return;
        setResult(r);
        setError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        if (err instanceof ApiError && err.status === 403) setForbidden(true);
        else setError(err instanceof Error ? err.message : "Couldn't load scenarios.");
      });
    return () => {
      cancelled = true;
    };
  }, [debouncedQ, publication, page]);

  const newScenario = (
    <Link href="/admin/content/scenarios/new" className={buttonVariants()}>
      <Plus data-icon="inline-start" />
      New scenario
    </Link>
  );
  const header = (
    <PageHeader
      title="Content"
      description="Write what engineers work on. Only published content reaches them; drafts are yours alone."
      actions={forbidden ? undefined : newScenario}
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

  return (
    <PageBody className="max-w-5xl">
      {header}
      <AdminNav />
      <ContentTabs />
      <p className="type-small -mt-2 text-muted-foreground">
        Written briefs any engineer can answer and get reviewed on. Listed oldest first, the order engineers see them.
      </p>

      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setPage(0);
          }}
          placeholder="Search by title"
          aria-label="Search scenarios"
          className="pl-9"
        />
      </div>

      <Tabs
        value={publication}
        onValueChange={(v) => {
          setPublication(v as PublicationFilter);
          setPage(0);
        }}
      >
        <TabsList>
          <TabsTrigger value="all">All</TabsTrigger>
          <TabsTrigger value="PUBLISHED">Published</TabsTrigger>
          <TabsTrigger value="DRAFT">Drafts</TabsTrigger>
          <TabsTrigger value="ARCHIVED">Archived</TabsTrigger>
        </TabsList>
      </Tabs>

      {error && (
        <Alert variant="destructive">
          <AlertTitle>Something went wrong</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {!result ? (
        !error && <Skeleton className="h-72 w-full rounded-xl" />
      ) : result.items.length === 0 ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <FilePlus2 />
            </EmptyMedia>
            <EmptyTitle>No scenarios here</EmptyTitle>
            <EmptyDescription>{debouncedQ || publication !== "all" ? "Try a different search or filter." : "Write the first scenario."}</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>{newScenario}</EmptyContent>
        </Empty>
      ) : (
        <div className="flex flex-col gap-4">
          <div className="rounded-xl border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Scenario</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Answers</TableHead>
                  <TableHead className="text-right">Updated</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {result.items.map((s) => (
                  <TableRow key={s.id}>
                    <TableCell>
                      <Link href={`/admin/content/scenarios/${s.id}`} className="font-medium text-foreground hover:underline">
                        {s.title || "Untitled scenario"}
                      </Link>
                    </TableCell>
                    <TableCell>
                      <PublicationBadge publication={s.publication} />
                    </TableCell>
                    <TableCell className="text-right tabular-nums text-muted-foreground">{s.submissions === 0 ? "—" : s.submissions}</TableCell>
                    <TableCell className="text-right text-muted-foreground">{s.updatedAt ? formatDate(s.updatedAt) : "—"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <Pager page={result.page} totalPages={result.totalPages} totalItems={result.totalItems} noun={["scenario", "scenarios"]} onPage={setPage} />
        </div>
      )}
    </PageBody>
  );
}

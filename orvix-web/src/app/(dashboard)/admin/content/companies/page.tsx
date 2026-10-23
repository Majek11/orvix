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
import { type Page } from "@/lib/adminApi";
import { CompanyMark } from "@/components/company/CompanyMark";
import { companyApi, type CompanyRow } from "@/lib/contentApi";

type PublicationFilter = "all" | "PUBLISHED" | "DRAFT" | "ARCHIVED";

export default function AdminCompaniesPage() {
  const [q, setQ] = useState("");
  const [debouncedQ, setDebouncedQ] = useState("");
  const [publication, setPublication] = useState<PublicationFilter>("all");
  const [page, setPage] = useState(0);
  const [result, setResult] = useState<Page<CompanyRow> | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQ(q.trim()), 250);
    return () => clearTimeout(t);
  }, [q]);

  useEffect(() => {
    let cancelled = false;
    companyApi
      .list({ q: debouncedQ, publication: publication === "all" ? undefined : publication, page })
      .then((r) => {
        if (cancelled) return;
        setResult(r);
        setError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        if (err instanceof ApiError && err.status === 403) setForbidden(true);
        else setError(err instanceof Error ? err.message : "Couldn't load companies.");
      });
    return () => {
      cancelled = true;
    };
  }, [debouncedQ, publication, page]);

  const newCompany = (
    <Link href="/admin/content/companies/new" className={buttonVariants()}>
      <Plus data-icon="inline-start" />
      New company
    </Link>
  );
  const header = (
    <PageHeader
      title="Content"
      description="Write what engineers work on. Only published content reaches them; drafts are yours alone."
      actions={forbidden ? undefined : newCompany}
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
        The fictional companies engineers join: brand, profile, teams, sprints and codebases. Engineers are only placed at published
        companies with at least one published ticket.
      </p>

      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setPage(0);
          }}
          placeholder="Search by name or industry"
          aria-label="Search companies"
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
            <EmptyTitle>No companies here</EmptyTitle>
            <EmptyDescription>{debouncedQ || publication !== "all" ? "Try a different search or filter." : "Create the first company."}</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>{newCompany}</EmptyContent>
        </Empty>
      ) : (
        <div className="flex flex-col gap-4">
          <div className="rounded-xl border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Company</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Teams · sprints</TableHead>
                  <TableHead className="text-right">Live tickets</TableHead>
                  <TableHead className="text-right">Engineers</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {result.items.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell>
                      <Link href={`/admin/content/companies/${c.id}`} className="flex items-center gap-3 hover:underline">
                        <CompanyMark name={c.name} color={c.brandColor} size="sm" />
                        <span className="flex min-w-0 flex-col">
                          <span className="font-medium text-foreground">{c.name}</span>
                          <span className="type-small truncate text-muted-foreground">{[c.industry, c.tagline].filter(Boolean).join(" · ")}</span>
                        </span>
                      </Link>
                    </TableCell>
                    <TableCell>
                      <PublicationBadge publication={c.publication} />
                    </TableCell>
                    <TableCell className="text-right tabular-nums text-muted-foreground">
                      {c.teams} · {c.sprints}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {c.publishedTickets === 0 ? <span className="text-alert-foreground">None</span> : c.publishedTickets}
                    </TableCell>
                    <TableCell className="text-right tabular-nums text-muted-foreground">{c.engineers === 0 ? "—" : c.engineers}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <Pager page={result.page} totalPages={result.totalPages} totalItems={result.totalItems} noun={["company", "companies"]} onPage={setPage} />
        </div>
      )}
    </PageBody>
  );
}

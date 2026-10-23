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
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/Skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ApiError } from "@/lib/api";
import { formatDate, type Page } from "@/lib/adminApi";
import { contentApi, humanEnum, type TicketRow } from "@/lib/contentApi";

type PublicationFilter = "all" | "PUBLISHED" | "DRAFT" | "ARCHIVED";

export default function AdminContentPage() {
  const [q, setQ] = useState("");
  const [debouncedQ, setDebouncedQ] = useState("");
  const [companyId, setCompanyId] = useState<string | null>(null);
  const [companyItems, setCompanyItems] = useState<{ label: string; value: string | null }[]>([{ label: "All companies", value: null }]);
  const [publication, setPublication] = useState<PublicationFilter>("all");
  const [page, setPage] = useState(0);
  const [result, setResult] = useState<Page<TicketRow> | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQ(q.trim()), 250);
    return () => clearTimeout(t);
  }, [q]);

  useEffect(() => {
    contentApi
      .ticketOptions()
      .then((o) => setCompanyItems([{ label: "All companies", value: null }, ...o.companies.map((c) => ({ label: c.name, value: c.id }))]))
      .catch(() => {
        // The list below reports access problems; the filter just stays at "All companies".
      });
  }, []);

  useEffect(() => {
    let cancelled = false;
    contentApi
      .tickets({ q: debouncedQ, companyId: companyId ?? undefined, publication: publication === "all" ? undefined : publication, page })
      .then((r) => {
        if (cancelled) return;
        setResult(r);
        setError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        if (err instanceof ApiError && err.status === 403) setForbidden(true);
        else setError(err instanceof Error ? err.message : "Couldn't load tickets.");
      });
    return () => {
      cancelled = true;
    };
  }, [debouncedQ, companyId, publication, page]);

  const newTicket = (
    <Link href="/admin/content/tickets/new" className={buttonVariants()}>
      <Plus data-icon="inline-start" />
      New ticket
    </Link>
  );
  const header = (
    <PageHeader
      title="Content"
      description="Write what engineers work on. Only published content reaches them; drafts are yours alone."
      actions={forbidden ? undefined : newTicket}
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
      <p className="type-small -mt-2 text-muted-foreground">Engineers get their company&apos;s published tickets in this order, one after another.</p>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(0);
            }}
            placeholder="Search by title"
            aria-label="Search tickets"
            className="pl-9"
          />
        </div>
        <Select
          items={companyItems}
          value={companyId}
          onValueChange={(v) => {
            setCompanyId(v as string | null);
            setPage(0);
          }}
        >
          <SelectTrigger className="sm:w-48" aria-label="Filter by company">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {companyItems.map((item) => (
                <SelectItem key={item.label} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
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
        !error && <Skeleton className="h-96 w-full rounded-xl" />
      ) : result.items.length === 0 ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <FilePlus2 />
            </EmptyMedia>
            <EmptyTitle>No tickets here</EmptyTitle>
            <EmptyDescription>
              {debouncedQ || companyId || publication !== "all"
                ? "Try a different search or filter."
                : "Write the first ticket engineers will pick up."}
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>{newTicket}</EmptyContent>
        </Empty>
      ) : (
        <div className="flex flex-col gap-4">
          <div className="rounded-xl border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-16">Order</TableHead>
                  <TableHead>Ticket</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Started by</TableHead>
                  <TableHead className="text-right">Updated</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {result.items.map((t) => (
                  <TableRow key={t.id}>
                    <TableCell className="text-muted-foreground tabular-nums">{t.sequence}</TableCell>
                    <TableCell>
                      <Link href={`/admin/content/tickets/${t.id}`} className="flex flex-col hover:underline">
                        <span className="font-medium text-foreground">{t.title || "Untitled ticket"}</span>
                        <span className="type-small text-muted-foreground">
                          {[t.companyName, t.teamName, t.category, humanEnum(t.difficulty)].filter(Boolean).join(" · ")}
                        </span>
                      </Link>
                    </TableCell>
                    <TableCell>
                      <PublicationBadge publication={t.publication} />
                    </TableCell>
                    <TableCell className="text-right tabular-nums text-muted-foreground">
                      {t.startedBy === 0 ? "—" : t.startedBy === 1 ? "1 engineer" : `${t.startedBy} engineers`}
                    </TableCell>
                    <TableCell className="text-right text-muted-foreground">{t.updatedAt ? formatDate(t.updatedAt) : "—"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <Pager page={result.page} totalPages={result.totalPages} totalItems={result.totalItems} noun={["ticket", "tickets"]} onPage={setPage} />
        </div>
      )}
    </PageBody>
  );
}

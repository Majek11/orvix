"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ScrollText, Search, X } from "lucide-react";
import { PageBody, PageHeader } from "@/components/app/PageHeader";
import { AdminForbidden, AdminNav, Pager } from "@/components/admin/AdminChrome";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/Skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ApiError } from "@/lib/api";
import { adminApi, formatDateTime, type AuditRow, type Page } from "@/lib/adminApi";

const TARGET_LABEL: Record<string, string> = {
  USER: "User",
  MENTOR_PROFILE: "Mentor profile",
  SESSION: "Session",
};

export default function AdminAuditPage() {
  // useSearchParams needs a Suspense boundary for static rendering.
  return (
    <Suspense fallback={null}>
      <AuditLog />
    </Suspense>
  );
}

function AuditLog() {
  const params = useSearchParams();
  const [actorId, setActorId] = useState(params.get("actorId"));
  const [targetId, setTargetId] = useState(params.get("targetId"));
  const [event, setEvent] = useState("");
  const [debouncedEvent, setDebouncedEvent] = useState("");
  const [adminOnly, setAdminOnly] = useState(!params.get("actorId"));
  const [page, setPage] = useState(0);
  const [result, setResult] = useState<Page<AuditRow> | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedEvent(event.trim()), 250);
    return () => clearTimeout(t);
  }, [event]);

  useEffect(() => {
    let cancelled = false;
    adminApi
      .audit({ event: debouncedEvent, actorId: actorId ?? undefined, targetId: targetId ?? undefined, adminOnly, page })
      .then((r) => {
        if (cancelled) return;
        setResult(r);
        setError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        if (err instanceof ApiError && err.status === 403) setForbidden(true);
        else setError(err instanceof Error ? err.message : "Couldn't load the audit log.");
      });
    return () => {
      cancelled = true;
    };
  }, [debouncedEvent, actorId, targetId, adminOnly, page]);

  const header = (
    <PageHeader title="Audit log" description="Sign-ins, account changes and every action an administrator takes, newest first." />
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

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <Tabs
          value={adminOnly ? "admin" : "all"}
          onValueChange={(v) => {
            setAdminOnly(v === "admin");
            setPage(0);
          }}
        >
          <TabsList>
            <TabsTrigger value="admin">Admin actions</TabsTrigger>
            <TabsTrigger value="all">Everything</TabsTrigger>
          </TabsList>
        </Tabs>
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={event}
            onChange={(e) => {
              setEvent(e.target.value);
              setPage(0);
            }}
            placeholder="Filter by event, e.g. suspended, login"
            aria-label="Filter by event"
            className="pl-9"
          />
        </div>
      </div>

      {(actorId || targetId) && (
        <div className="flex flex-wrap items-center gap-2">
          {actorId && (
            <FilterChip label="By one user" onClear={() => setActorId(null)} />
          )}
          {targetId && (
            <FilterChip label="About one record" onClear={() => setTargetId(null)} />
          )}
        </div>
      )}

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
              <ScrollText />
            </EmptyMedia>
            <EmptyTitle>Nothing recorded</EmptyTitle>
            <EmptyDescription>No entries match these filters.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="flex flex-col gap-4">
          <div className="rounded-xl border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>When</TableHead>
                  <TableHead>Who</TableHead>
                  <TableHead>What</TableHead>
                  <TableHead>Details</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {result.items.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell className="whitespace-nowrap text-muted-foreground">{formatDateTime(r.createdAt)}</TableCell>
                    <TableCell>
                      {r.actorId ? (
                        <Link href={`/admin/users/${r.actorId}`} className="hover:underline">
                          {r.actorEmail ?? "Deleted user"}
                        </Link>
                      ) : (
                        <span className="text-muted-foreground">System</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <span className="flex flex-wrap items-center gap-1.5">
                        {r.event}
                        {r.targetType && <Badge variant="outline">{TARGET_LABEL[r.targetType] ?? r.targetType}</Badge>}
                      </span>
                    </TableCell>
                    <TableCell className="max-w-80 whitespace-normal text-muted-foreground">
                      {r.targetType === "USER" && r.targetId ? (
                        <Link href={`/admin/users/${r.targetId}`} className="hover:underline">
                          {r.details}
                        </Link>
                      ) : (
                        r.details
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <Pager page={result.page} totalPages={result.totalPages} totalItems={result.totalItems} noun={["entry", "entries"]} onPage={setPage} />
        </div>
      )}
    </PageBody>
  );
}

function FilterChip({ label, onClear }: { label: string; onClear: () => void }) {
  return (
    <Badge variant="secondary" className="gap-1 pr-1">
      {label}
      <Button variant="ghost" size="icon-xs" onClick={onClear} aria-label={`Clear filter: ${label}`}>
        <X />
      </Button>
    </Badge>
  );
}

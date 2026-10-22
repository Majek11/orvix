"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { CalendarX } from "lucide-react";
import { PageBody, PageHeader } from "@/components/app/PageHeader";
import { AdminForbidden, AdminNav, ConfirmAction, Pager } from "@/components/admin/AdminChrome";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/Skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ApiError } from "@/lib/api";
import { adminApi, formatDateTime, humanRole, type AdminSessionRow, type Page } from "@/lib/adminApi";
import { formatMoney } from "@/lib/billingApi";

type Filter = "upcoming" | "all" | "COMPLETED" | "CANCELLED";

const PAYMENT_LABEL: Record<string, string> = {
  PAID: "paid",
  AWAITING: "unpaid",
  REFUNDED: "refunded",
  REFUND_FAILED: "refund failed: refund it in Paystack",
  EXPIRED: "not paid",
};

export default function AdminSessionsPage() {
  const [filter, setFilter] = useState<Filter>("upcoming");
  const [page, setPage] = useState(0);
  const [result, setResult] = useState<Page<AdminSessionRow> | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState<AdminSessionRow | null>(null);

  const load = useCallback(() => {
    return adminApi
      .sessions({ status: filter === "all" ? undefined : filter, page })
      .then((r) => {
        setResult(r);
        setError(null);
      })
      .catch((err) => {
        if (err instanceof ApiError && err.status === 403) setForbidden(true);
        else setError(err instanceof Error ? err.message : "Couldn't load sessions.");
      });
  }, [filter, page]);

  useEffect(() => {
    load();
  }, [load]);

  const header = <PageHeader title="Mentor sessions" description="Every booked session between an engineer and a mentor." />;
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

      <Tabs
        value={filter}
        onValueChange={(v) => {
          setResult(null);
          setFilter(v as Filter);
          setPage(0);
        }}
      >
        <TabsList>
          <TabsTrigger value="upcoming">Upcoming</TabsTrigger>
          <TabsTrigger value="COMPLETED">Completed</TabsTrigger>
          <TabsTrigger value="CANCELLED">Cancelled</TabsTrigger>
          <TabsTrigger value="all">All</TabsTrigger>
        </TabsList>
      </Tabs>

      {notice && (
        <Alert>
          <AlertDescription>{notice}</AlertDescription>
        </Alert>
      )}
      {error && (
        <Alert variant="destructive">
          <AlertTitle>Something went wrong</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {!result ? (
        !error && <Skeleton className="h-80 w-full rounded-xl" />
      ) : result.items.length === 0 ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <CalendarX />
            </EmptyMedia>
            <EmptyTitle>No sessions</EmptyTitle>
            <EmptyDescription>Nothing matches this filter.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="flex flex-col gap-4">
          <div className="rounded-xl border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>When</TableHead>
                  <TableHead>Topic</TableHead>
                  <TableHead>Engineer</TableHead>
                  <TableHead>Mentor</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="sr-only">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {result.items.map((s) => {
                  const cancellable = (s.status === "PENDING" || s.status === "SCHEDULED") && !s.meetingStarted;
                  return (
                    <TableRow key={s.id}>
                      <TableCell className="whitespace-nowrap">{formatDateTime(s.scheduledStart)}</TableCell>
                      <TableCell className="max-w-56 truncate">{s.topic || "No topic"}</TableCell>
                      <TableCell>
                        <Link href={`/admin/users/${s.engineerId}`} className="hover:underline">
                          {s.engineerName ?? "Unknown"}
                        </Link>
                      </TableCell>
                      <TableCell>{s.mentorName ?? "Unknown"}</TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-1">
                          <Badge variant={s.status === "CANCELLED" || s.status === "NO_SHOW" ? "outline" : "secondary"}>
                            {s.paymentStatus === "AWAITING" ? "Awaiting payment" : humanRole(s.status).replace("_", " ")}
                          </Badge>
                          {s.priceMinor ? (
                            <Badge variant={s.paymentStatus === "REFUND_FAILED" ? "destructive" : "outline"}>
                              {formatMoney(s.priceMinor, "NGN")} {PAYMENT_LABEL[s.paymentStatus] ?? ""}
                            </Badge>
                          ) : null}
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        {cancellable && (
                          <Button variant="ghost" size="sm" onClick={() => setCancelling(s)}>
                            Cancel
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
          <Pager page={result.page} totalPages={result.totalPages} totalItems={result.totalItems} noun={["session", "sessions"]} onPage={setPage} />
        </div>
      )}

      <ConfirmAction
        open={cancelling !== null}
        onOpenChange={(o) => !o && setCancelling(null)}
        title="Cancel this session?"
        description={
          cancelling
            ? `${cancelling.topic || "Session"} with ${cancelling.mentorName ?? "the mentor"} on ${formatDateTime(cancelling.scheduledStart)}. Both people see the cancellation in their activity.${cancelling.paymentStatus === "PAID" ? " The engineer is refunded in full." : ""}`
            : ""
        }
        confirmLabel="Cancel session"
        destructive
        reasonLabel="Reason"
        onConfirm={async (reason) => {
          if (!cancelling) return;
          setNotice(null);
          await adminApi.cancelSession(cancelling.id, reason);
          await load();
          setNotice("Session cancelled.");
        }}
      />
    </PageBody>
  );
}

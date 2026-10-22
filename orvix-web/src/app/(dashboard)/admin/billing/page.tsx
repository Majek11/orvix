"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Receipt } from "lucide-react";
import { PageBody, PageHeader } from "@/components/app/PageHeader";
import { AdminForbidden, AdminNav, Pager } from "@/components/admin/AdminChrome";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/Skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ApiError } from "@/lib/api";
import type { Page } from "@/lib/adminApi";
import { billingApi, formatDay, formatMoney, type AdminPaymentRow, type AdminSubscriptionRow } from "@/lib/billingApi";

type View = "subscriptions" | "payments";

export default function AdminBillingPage() {
  const [view, setView] = useState<View>("subscriptions");
  const [page, setPage] = useState(0);
  const [subs, setSubs] = useState<Page<AdminSubscriptionRow> | null>(null);
  const [payments, setPayments] = useState<Page<AdminPaymentRow> | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const request = view === "subscriptions" ? billingApi.adminSubscriptions(page) : billingApi.adminPayments(page);
    request
      .then((r) => {
        if (cancelled) return;
        if (view === "subscriptions") setSubs(r as Page<AdminSubscriptionRow>);
        else setPayments(r as Page<AdminPaymentRow>);
        setError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        if (err instanceof ApiError && err.status === 403) setForbidden(true);
        else setError(err instanceof Error ? err.message : "Couldn't load billing.");
      });
    return () => {
      cancelled = true;
    };
  }, [view, page]);

  const header = <PageHeader title="Billing" description="Who has Pro, how they got it, and every payment." />;
  if (forbidden) {
    return (
      <PageBody className="max-w-5xl">
        {header}
        <AdminForbidden />
      </PageBody>
    );
  }
  const current = view === "subscriptions" ? subs : payments;

  return (
    <PageBody className="max-w-5xl">
      {header}
      <AdminNav />
      <Tabs
        value={view}
        onValueChange={(v) => {
          setView(v as View);
          setPage(0);
        }}
      >
        <TabsList>
          <TabsTrigger value="subscriptions">Subscriptions</TabsTrigger>
          <TabsTrigger value="payments">Payments</TabsTrigger>
        </TabsList>
      </Tabs>

      {error && (
        <Alert variant="destructive">
          <AlertTitle>Something went wrong</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {!current ? (
        !error && <Skeleton className="h-80 w-full rounded-xl" />
      ) : current.items.length === 0 ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Receipt />
            </EmptyMedia>
            <EmptyTitle>Nothing yet</EmptyTitle>
            <EmptyDescription>
              {view === "subscriptions" ? "Nobody has Pro yet. You can grant it from a user's page." : "No payments have been made."}
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="flex flex-col gap-4">
          <div className="rounded-xl border">
            {view === "subscriptions" && subs ? (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>User</TableHead>
                    <TableHead>Source</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Pro until</TableHead>
                    <TableHead className="text-right">Price</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {subs.items.map((s) => (
                    <TableRow key={s.userId}>
                      <TableCell>
                        <Link href={`/admin/users/${s.userId}`} className="hover:underline">
                          {s.email ?? "Deleted user"}
                        </Link>
                      </TableCell>
                      <TableCell>{s.provider === "COMP" ? <Badge variant="secondary">Granted</Badge> : "Paystack"}</TableCell>
                      <TableCell>{s.status.replace("_", " ").toLowerCase()}</TableCell>
                      <TableCell>{formatDay(s.currentPeriodEnd)}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        {s.amountMinor && s.currency ? formatMoney(s.amountMinor, s.currency) : "—"}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : (
              payments && (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>User</TableHead>
                      <TableHead>What</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {payments.items.map((p) => (
                      <TableRow key={p.id}>
                        <TableCell className="whitespace-nowrap">{formatDay(p.paidAt ?? p.createdAt)}</TableCell>
                        <TableCell>
                          {p.userId ? (
                            <Link href={`/admin/users/${p.userId}`} className="hover:underline">
                              {p.email ?? "Deleted user"}
                            </Link>
                          ) : (
                            "—"
                          )}
                        </TableCell>
                        <TableCell>{p.description}</TableCell>
                        <TableCell>
                          <Badge variant={p.status === "SUCCESS" ? "secondary" : "outline"}>{p.status.toLowerCase()}</Badge>
                        </TableCell>
                        <TableCell className="text-right tabular-nums">{formatMoney(p.amountMinor, p.currency)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )
            )}
          </div>
          <Pager
            page={current.page}
            totalPages={current.totalPages}
            totalItems={current.totalItems}
            noun={view === "subscriptions" ? ["subscription", "subscriptions"] : ["payment", "payments"]}
            onPage={setPage}
          />
        </div>
      )}
    </PageBody>
  );
}

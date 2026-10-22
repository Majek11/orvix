"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { PageBody, PageHeader } from "@/components/app/PageHeader";
import { AdminForbidden, AdminNav, StatTile } from "@/components/admin/AdminChrome";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/Skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ApiError } from "@/lib/api";
import { adminApi, formatCount, formatUsd, humanRole, ROLES, type AdminOverview } from "@/lib/adminApi";

export default function AdminOverviewPage() {
  const [data, setData] = useState<AdminOverview | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    adminApi
      .overview()
      .then(setData)
      .catch((err) => {
        if (err instanceof ApiError && err.status === 403) setForbidden(true);
        else setError(err instanceof Error ? err.message : "Couldn't load the overview.");
      });
  }, []);

  const header = <PageHeader title="Admin console" description="The state of the platform, and the tools to look after it." />;
  if (forbidden) {
    return (
      <PageBody className="max-w-5xl">
        {header}
        <AdminForbidden />
      </PageBody>
    );
  }

  const month = new Date().toLocaleDateString(undefined, { month: "long" });

  return (
    <PageBody className="max-w-5xl">
      {header}
      <AdminNav />

      {error && (
        <Alert variant="destructive">
          <AlertTitle>Something went wrong</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {!data ? (
        !error && <Skeleton className="h-72 w-full rounded-xl" />
      ) : (
        <>
          <section className="flex flex-col gap-3" aria-labelledby="users-heading">
            <h2 id="users-heading" className="type-label">Users</h2>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              <StatTile
                label="Accounts"
                value={formatCount(data.usersTotal)}
                note={`${formatCount(data.usersVerified)} verified`}
              />
              <StatTile label="New in the last 7 days" value={formatCount(data.newUsersLast7Days)} note={`${formatCount(data.newUsersLast30Days)} in 30 days`} />
              <StatTile label="Signed in, last 7 days" value={formatCount(data.activeUsersLast7Days)} />
              <StatTile label="Suspended" value={formatCount(data.usersSuspended)} />
            </div>
            <p className="type-small text-muted-foreground">
              {ROLES.map((r) => `${humanRole(r)}s: ${formatCount(data.usersByRole[r] ?? 0)}`).join(" · ")}
            </p>
          </section>

          <section className="flex flex-col gap-3" aria-labelledby="mentor-heading">
            <h2 id="mentor-heading" className="type-label">AI mentor, {month}</h2>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
              <StatTile label="Replies" value={formatCount(data.mentorRepliesThisMonth)} />
              <StatTile label="Model cost" value={formatUsd(data.mentorCostMicrosThisMonth)} note="At Anthropic list prices" />
              <StatTile label="Engineers using it" value={formatCount(data.mentorActiveEngineersThisMonth)} />
            </div>
            {data.topMentorUsersThisMonth.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle>Highest usage this month</CardTitle>
                  <CardDescription>Engineers whose mentor conversations cost the most.</CardDescription>
                </CardHeader>
                <CardContent>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Engineer</TableHead>
                        <TableHead className="text-right">Replies</TableHead>
                        <TableHead className="text-right">Cost</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {data.topMentorUsersThisMonth.map((u) => (
                        <TableRow key={u.userId}>
                          <TableCell>
                            <Link href={`/admin/users/${u.userId}`} className="text-link underline-offset-4 hover:underline">
                              {u.email ?? "Deleted user"}
                            </Link>
                          </TableCell>
                          <TableCell className="text-right tabular-nums">{formatCount(u.replies)}</TableCell>
                          <TableCell className="text-right tabular-nums">{formatUsd(u.costMicros)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            )}
          </section>

          <section className="flex flex-col gap-3" aria-labelledby="sessions-heading">
            <h2 id="sessions-heading" className="type-label">Mentor sessions</h2>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              <StatTile label="Upcoming" value={formatCount(data.sessionsUpcoming)} />
              <StatTile label="Completed, last 30 days" value={formatCount(data.sessionsCompletedLast30Days)} />
              <StatTile label="Cancelled, last 30 days" value={formatCount(data.sessionsCancelledLast30Days)} />
              <StatTile label="Mentor profiles to review" value={formatCount(data.mentorProfilesPending)} />
            </div>
            {data.mentorProfilesPending > 0 && (
              <Link href="/admin/mentors" className="type-small text-link underline-offset-4 hover:underline">
                Review pending mentor profiles
              </Link>
            )}
          </section>
        </>
      )}
    </PageBody>
  );
}

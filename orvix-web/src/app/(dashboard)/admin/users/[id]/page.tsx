"use client";

import { use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { PageBody, PageHeader } from "@/components/app/PageHeader";
import { AdminForbidden, ConfirmAction } from "@/components/admin/AdminChrome";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/Skeleton";
import { Spinner } from "@/components/ui/spinner";
import { ApiError } from "@/lib/api";
import {
  adminApi,
  formatCount,
  formatDate,
  formatDateTime,
  formatUsd,
  humanRole,
  ROLES,
  userName,
  type AdminUserDetail,
  type AuditRow,
  type Role,
} from "@/lib/adminApi";
import { useMe } from "@/lib/me";

const ROLE_ITEMS = ROLES.map((r) => ({ label: humanRole(r), value: r }));
type Dialog = "suspend" | "reinstate" | "signOut" | "grantPro" | "revokePro" | null;

function inDays(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

export default function AdminUserPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const me = useMe();
  const [detail, setDetail] = useState<AdminUserDetail | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [role, setRole] = useState<Role | null>(null);
  const [savingRole, setSavingRole] = useState(false);
  const [resending, setResending] = useState(false);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [grantUntil, setGrantUntil] = useState(inDays(90));

  const load = useCallback(() => {
    return adminApi
      .user(id)
      .then((d) => {
        setDetail(d);
        setRole(d.user.role);
        setError(null);
      })
      .catch((err) => {
        if (err instanceof ApiError && err.status === 403) setForbidden(true);
        else setError(err instanceof Error ? err.message : "Couldn't load this user.");
      });
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const run = async (action: () => Promise<unknown>, done: string) => {
    setNotice(null);
    await action();
    await load();
    setNotice(done);
  };

  const back = (
    <Link href="/admin/users" className="type-small inline-flex items-center gap-1 text-muted-foreground hover:text-foreground">
      <ArrowLeft className="size-3.5" /> Users
    </Link>
  );

  if (forbidden) {
    return (
      <PageBody className="max-w-4xl">
        {back}
        <AdminForbidden />
      </PageBody>
    );
  }
  if (!detail) {
    return (
      <PageBody className="max-w-4xl">
        {back}
        {error ? (
          <Alert variant="destructive">
            <AlertTitle>Something went wrong</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : (
          <Skeleton className="h-96 w-full rounded-xl" />
        )}
      </PageBody>
    );
  }

  const u = detail.user;
  const isSelf = me?.id === u.id;

  return (
    <PageBody className="max-w-4xl">
      {back}
      <PageHeader
        title={userName(u)}
        description={
          <span className="flex flex-wrap items-center gap-2">
            {u.email}
            <Badge variant="secondary">{humanRole(u.role)}</Badge>
            {u.suspended && <Badge variant="destructive">Suspended</Badge>}
            {!u.emailVerified && <Badge variant="outline">Email not verified</Badge>}
          </span>
        }
      />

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
      {u.suspended && (
        <Alert variant="destructive">
          <AlertTitle>Suspended {formatDateTime(detail.suspendedAt)}</AlertTitle>
          <AlertDescription>{detail.suspendedReason}</AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Account</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="grid grid-cols-1 gap-x-8 gap-y-3 sm:grid-cols-2">
            <Fact label="Joined" value={formatDate(u.createdAt)} />
            <Fact label="Last signed in" value={formatDateTime(detail.lastSignInAt)} />
            <Fact label="GitHub" value={detail.githubUsername ? `@${detail.githubUsername}` : "Not connected"} />
            <Fact label="Mentor sessions booked" value={formatCount(detail.sessionsBookedAsEngineer)} />
            <Fact label="AI mentor replies this month" value={formatCount(detail.mentorRepliesThisMonth)} />
            <Fact label="AI mentor cost, all time" value={formatUsd(detail.mentorCostMicrosAllTime)} />
            <Fact label="Incidents started" value={formatCount(detail.incidentsStarted)} />
            <Fact
              label="Plan"
              value={
                detail.proSource
                  ? `Pro until ${formatDate(detail.proUntil as string)}${detail.proSource === "COMP" ? " (granted)" : " (paying)"}`
                  : "Free"
              }
            />
          </dl>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Actions</CardTitle>
          <CardDescription>
            {isSelf ? "This is your own account: you can't change your role or suspend yourself." : "Every action is recorded in the audit log."}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-6">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <span className="type-label sm:w-40">Role</span>
            <Select items={ROLE_ITEMS} value={role} onValueChange={(v) => setRole(v as Role)} disabled={isSelf}>
              <SelectTrigger className="sm:w-48" aria-label="Role">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {ROLE_ITEMS.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
            <Button
              variant="outline"
              disabled={isSelf || savingRole || role === u.role || !role}
              onClick={async () => {
                setSavingRole(true);
                setError(null);
                try {
                  await run(() => adminApi.changeRole(u.id, role as Role), `Role changed to ${humanRole(role as Role)}. Their current sessions were ended.`);
                } catch (err) {
                  setError(err instanceof Error ? err.message : "Couldn't change the role.");
                } finally {
                  setSavingRole(false);
                }
              }}
            >
              {savingRole && <Spinner data-icon="inline-start" />}
              Save role
            </Button>
          </div>

          <div className="flex flex-wrap gap-2">
            {u.suspended ? (
              <Button variant="outline" onClick={() => setDialog("reinstate")}>
                Reinstate account
              </Button>
            ) : (
              <Button variant="destructive" disabled={isSelf} onClick={() => setDialog("suspend")}>
                Suspend account
              </Button>
            )}
            <Button variant="outline" onClick={() => setDialog("signOut")}>
              Sign out everywhere
            </Button>
            {detail.proSource === "COMP" ? (
              <Button variant="outline" onClick={() => setDialog("revokePro")}>
                Revoke granted Pro
              </Button>
            ) : (
              !detail.proSource && (
                <Button variant="outline" onClick={() => setDialog("grantPro")}>
                  Grant Pro
                </Button>
              )
            )}
            {!u.emailVerified && (
              <Button
                variant="outline"
                disabled={resending}
                onClick={async () => {
                  setResending(true);
                  setError(null);
                  try {
                    await run(() => adminApi.resendVerification(u.id), "Verification email sent (unless one was sent in the last few minutes).");
                  } catch (err) {
                    setError(err instanceof Error ? err.message : "Couldn't resend the email.");
                  } finally {
                    setResending(false);
                  }
                }}
              >
                {resending && <Spinner data-icon="inline-start" />}
                Resend verification email
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      <ActivityCard
        title="Admin actions on this account"
        empty="No administrator has changed this account."
        rows={detail.adminActions}
        moreHref={`/admin/audit?targetId=${u.id}`}
      />
      <ActivityCard
        title="Recent activity"
        empty="No recorded activity yet."
        rows={detail.recentActivity}
        moreHref={`/admin/audit?actorId=${u.id}`}
      />

      <ConfirmAction
        open={dialog === "suspend"}
        onOpenChange={(o) => !o && setDialog(null)}
        title={`Suspend ${userName(u)}?`}
        description="They are signed out everywhere at once and can't sign in again until an administrator reinstates the account. Nothing is deleted."
        confirmLabel="Suspend account"
        destructive
        reasonLabel="Reason"
        onConfirm={(reason) => run(() => adminApi.suspend(u.id, reason), "Account suspended and signed out everywhere.")}
      />
      <ConfirmAction
        open={dialog === "reinstate"}
        onOpenChange={(o) => !o && setDialog(null)}
        title={`Reinstate ${userName(u)}?`}
        description="They can sign in again straight away."
        confirmLabel="Reinstate account"
        onConfirm={() => run(() => adminApi.reinstate(u.id), "Account reinstated.")}
      />
      <ConfirmAction
        open={dialog === "grantPro"}
        onOpenChange={(o) => !o && setDialog(null)}
        title={`Grant Pro to ${userName(u)}?`}
        description="They get every Pro feature at no charge until the date you choose. They aren't charged and nothing renews."
        confirmLabel="Grant Pro"
        reasonLabel="Why"
        onConfirm={(reason) =>
          run(() => adminApi.grantPro(u.id, new Date(`${grantUntil}T23:59:59`).toISOString(), reason), `Pro granted until ${formatDate(grantUntil)}.`)
        }
      >
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="grant-until">Pro until</FieldLabel>
            <Input id="grant-until" type="date" min={inDays(1)} value={grantUntil} onChange={(e) => setGrantUntil(e.target.value)} />
          </Field>
        </FieldGroup>
      </ConfirmAction>
      <ConfirmAction
        open={dialog === "revokePro"}
        onOpenChange={(o) => !o && setDialog(null)}
        title="Revoke granted Pro?"
        description="They move to the Free plan straight away."
        confirmLabel="Revoke Pro"
        destructive
        onConfirm={() => run(() => adminApi.revokePro(u.id), "Granted Pro revoked.")}
      />
      <ConfirmAction
        open={dialog === "signOut"}
        onOpenChange={(o) => !o && setDialog(null)}
        title={`Sign ${userName(u)} out everywhere?`}
        description="Every session on every device ends now. They can sign in again with their password or GitHub."
        confirmLabel="Sign out everywhere"
        onConfirm={() => run(() => adminApi.signOut(u.id), "Signed out everywhere.")}
      />
    </PageBody>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="type-small text-muted-foreground">{label}</dt>
      <dd className="type-body text-foreground">{value}</dd>
    </div>
  );
}

function ActivityCard({ title, empty, rows, moreHref }: { title: string; empty: string; rows: AuditRow[]; moreHref: string }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {rows.length === 0 ? (
          <p className="type-small text-muted-foreground">{empty}</p>
        ) : (
          <ul className="flex flex-col divide-y">
            {rows.map((r) => (
              <li key={r.id} className="flex flex-col gap-0.5 py-2 first:pt-0 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
                <span className="type-small text-foreground">
                  {r.event}
                  {r.details && <span className="text-muted-foreground"> · {r.details}</span>}
                  {r.actorEmail && r.targetType && <span className="text-muted-foreground"> · by {r.actorEmail}</span>}
                </span>
                <span className="type-small shrink-0 text-muted-foreground">{formatDateTime(r.createdAt)}</span>
              </li>
            ))}
          </ul>
        )}
        <Link href={moreHref} className="type-small text-link underline-offset-4 hover:underline">
          See all in the audit log
        </Link>
      </CardContent>
    </Card>
  );
}

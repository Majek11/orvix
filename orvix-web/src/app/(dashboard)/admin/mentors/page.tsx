"use client";

import { useCallback, useEffect, useState } from "react";
import { ExternalLink, ShieldCheck, UserCheck } from "lucide-react";
import { PageBody, PageHeader } from "@/components/app/PageHeader";
import { AdminNav } from "@/components/admin/AdminChrome";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/Skeleton";
import { Spinner } from "@/components/ui/spinner";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { ApiError, fetchWithAuth } from "@/lib/api";
import type { HumanMentor } from "@/lib/mentorshipApi";

type Status = HumanMentor["approvalStatus"];

/**
 * Mentor approvals (curated mentors). Administrators only: the API refuses everyone else, and this
 * page shows that refusal rather than deciding access itself.
 */
export default function MentorApprovalsPage() {
  const [status, setStatus] = useState<Status>("PENDING");
  const [profiles, setProfiles] = useState<HumanMentor[] | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback((s: Status) => {
    return fetchWithAuth<HumanMentor[]>(`/admin/mentors?status=${s}`)
      .then((data) => {
        setProfiles(data);
        setError(null);
      })
      .catch((err) => {
        if (err instanceof ApiError && err.status === 403) setForbidden(true);
        else setError(err instanceof Error ? err.message : "Failed to load mentor profiles.");
        setProfiles([]);
      });
  }, []);

  useEffect(() => {
    load(status);
  }, [status, load]);

  const decide = async (id: string, action: "approve" | "reject" | "suspend") => {
    setBusy(id + action);
    setError(null);
    try {
      await fetchWithAuth(`/admin/mentors/${id}/${action}`, {
        method: "POST",
        body: JSON.stringify({ note: notes[id] ?? "" }),
      });
      await load(status);
    } catch (err) {
      setError(err instanceof Error ? err.message : "The action failed.");
    } finally {
      setBusy(null);
    }
  };

  const header = (
    <PageHeader
      title="Mentor approvals"
      description="Engineers can only find and book mentors an administrator has approved."
    />
  );

  if (forbidden) {
    return (
      <PageBody className="max-w-4xl">
        {header}
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <ShieldCheck />
            </EmptyMedia>
            <EmptyTitle>Administrators only</EmptyTitle>
            <EmptyDescription>Your account can&apos;t review mentor profiles.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      </PageBody>
    );
  }

  return (
    <PageBody className="max-w-4xl">
      {header}
      <AdminNav />

      <Tabs value={status} onValueChange={(v) => { setProfiles(null); setStatus(v as Status); }}>
        <TabsList>
          <TabsTrigger value="PENDING">Pending</TabsTrigger>
          <TabsTrigger value="APPROVED">Approved</TabsTrigger>
          <TabsTrigger value="REJECTED">Rejected</TabsTrigger>
          <TabsTrigger value="SUSPENDED">Suspended</TabsTrigger>
        </TabsList>
      </Tabs>

      {error && (
        <Alert variant="destructive">
          <AlertTitle>Something went wrong</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {profiles === null ? (
        <Skeleton className="h-40 w-full rounded-xl" />
      ) : profiles.length === 0 ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <UserCheck />
            </EmptyMedia>
            <EmptyTitle>Nothing here</EmptyTitle>
            <EmptyDescription>No mentor profiles have this status.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="flex flex-col gap-4">
          {profiles.map((p) => (
            <Card key={p.id}>
              <CardHeader>
                <CardTitle className="flex flex-wrap items-center gap-2">
                  {p.mentorName}
                  <Badge variant={p.isPublished ? "secondary" : "outline"}>{p.isPublished ? "Published" : "Not published"}</Badge>
                </CardTitle>
                <CardDescription>
                  {[p.headline, p.role, p.company].filter(Boolean).join(" · ") || "No headline yet"}
                  {p.yearsExperience ? ` · ${p.yearsExperience} years` : ""}
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-3">
                {p.bio && <p className="type-small text-muted-foreground">{p.bio}</p>}
                {p.calendlyUrl && (
                  <a href={p.calendlyUrl} target="_blank" rel="noopener noreferrer" className="type-small inline-flex items-center gap-1 text-link underline-offset-4 hover:underline">
                    Scheduling link <ExternalLink className="size-3.5" />
                  </a>
                )}
                {p.reviewNote && <p className="type-small">Last note: &ldquo;{p.reviewNote}&rdquo;</p>}
                <Textarea
                  aria-label={`Note for ${p.mentorName}`}
                  placeholder="Note for the mentor (required to reject or suspend)"
                  maxLength={500}
                  rows={2}
                  value={notes[p.id] ?? ""}
                  onChange={(e) => setNotes((n) => ({ ...n, [p.id]: e.target.value }))}
                />
                <div className="flex flex-wrap justify-end gap-2">
                  {status !== "APPROVED" && (
                    <Button onClick={() => decide(p.id, "approve")} disabled={busy !== null}>
                      {busy === p.id + "approve" && <Spinner data-icon="inline-start" />}
                      Approve
                    </Button>
                  )}
                  {status === "PENDING" && (
                    <Button variant="outline" onClick={() => decide(p.id, "reject")} disabled={busy !== null || !notes[p.id]?.trim()}>
                      Reject
                    </Button>
                  )}
                  {status === "APPROVED" && (
                    <Button variant="destructive" onClick={() => decide(p.id, "suspend")} disabled={busy !== null || !notes[p.id]?.trim()}>
                      Suspend
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </PageBody>
  );
}

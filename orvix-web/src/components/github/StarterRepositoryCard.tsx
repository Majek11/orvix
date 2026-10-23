"use client";

import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, CircleDashed, Copy, ExternalLink, GitBranch, RefreshCw, XCircle } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/Skeleton";
import { Spinner } from "@/components/ui/spinner";
import { ApiError, fetchWithAuth, getGitHubConnectUrl } from "@/lib/api";
import { rememberGitHubOAuthState } from "@/lib/githubOAuthState";
import { cn } from "@/lib/utils";

interface CheckStep {
  kind: "BUILD" | "HEALTH" | "CRITERION";
  criterion: number | null;
  name: string;
  status: string | null;
  conclusion: string | null;
}

interface StarterStatus {
  githubConnected: boolean;
  workflowPermission: boolean;
  language: string;
  repository: { fullName: string; htmlUrl: string; cloneUrl: string } | null;
  checks: {
    status: "NO_RUNS" | "QUEUED" | "IN_PROGRESS" | "COMPLETED" | "UNAVAILABLE";
    conclusion: string | null;
    branch: string | null;
    commit: string | null;
    runUrl: string | null;
    updatedAt: string | null;
    criteriaPassed: number;
    criteriaTotal: number;
    steps: CheckStep[];
  } | null;
}

/**
 * The ticket's starter repository: create it in the engineer's GitHub (a skeleton, one failing test per
 * acceptance criterion and a checks workflow), then follow the latest checks run, one row per criterion.
 */
export function StarterRepositoryCard({ onLinked }: { onLinked?: () => void }) {
  const [status, setStatus] = useState<StarterStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPrivate, setIsPrivate] = useState(false);
  const [copied, setCopied] = useState(false);

  const load = useCallback(async () => {
    setRefreshing(true);
    try {
      setStatus(await fetchWithAuth<StarterStatus>("/journey/workspace/starter"));
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't load your repository.");
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetchWithAuth<StarterStatus>("/journey/workspace/starter")
      .then((s) => !cancelled && setStatus(s))
      .catch((err) => !cancelled && setError(err instanceof Error ? err.message : "Couldn't load your repository."));
    return () => {
      cancelled = true;
    };
  }, []);

  // Follow a run while GitHub is still working on it.
  const running = status?.checks?.status === "QUEUED" || status?.checks?.status === "IN_PROGRESS";
  useEffect(() => {
    if (!running) return;
    const t = setInterval(load, 15000);
    return () => clearInterval(t);
  }, [running, load]);

  const connectGitHub = async () => {
    setBusy(true);
    try {
      const { authorizeUrl, state } = await getGitHubConnectUrl();
      rememberGitHubOAuthState(state);
      window.location.href = authorizeUrl;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't start the GitHub connection.");
      setBusy(false);
    }
  };

  const create = async () => {
    setBusy(true);
    setError(null);
    try {
      setStatus(await fetchWithAuth<StarterStatus>("/journey/workspace/starter", { method: "POST", body: JSON.stringify({ private: isPrivate }) }));
      onLinked?.();
    } catch (err) {
      if (err instanceof ApiError && err.code === "GITHUB_RECONNECT") await load();
      setError(err instanceof Error ? err.message : "The repository couldn't be created.");
    } finally {
      setBusy(false);
    }
  };

  if (!status) {
    return error ? (
      <Alert variant="destructive">
        <AlertDescription>{error}</AlertDescription>
      </Alert>
    ) : (
      <Skeleton className="h-40 w-full rounded-xl" />
    );
  }

  const checks = status.checks;
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <GitBranch className="size-4 text-muted-foreground" />
          Starter repository and checks
        </CardTitle>
        <CardDescription>
          A {status.language} starter in your GitHub: a small skeleton, one failing test per acceptance criterion and a workflow that checks
          each criterion on every push.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {!status.repository && !status.githubConnected && (
          <div className="flex flex-col items-start gap-3">
            <p className="type-small text-muted-foreground">Connect GitHub so Orvix can create the repository in your account.</p>
            <Button onClick={connectGitHub} disabled={busy}>
              {busy && <Spinner data-icon="inline-start" />}
              Connect GitHub
            </Button>
          </div>
        )}

        {!status.repository && status.githubConnected && !status.workflowPermission && (
          <div className="flex flex-col items-start gap-3">
            <p className="type-small text-muted-foreground">
              Orvix needs one more GitHub permission to add the checks file (GitHub calls it &quot;workflow&quot;). Reconnect once and
              approve it.
            </p>
            <Button onClick={connectGitHub} disabled={busy}>
              {busy && <Spinner data-icon="inline-start" />}
              Reconnect GitHub
            </Button>
          </div>
        )}

        {!status.repository && status.githubConnected && status.workflowPermission && (
          <div className="flex flex-col items-start gap-3">
            <label className="type-small flex items-center gap-2">
              <input type="checkbox" className="size-4 accent-primary" checked={isPrivate} onChange={(e) => setIsPrivate(e.target.checked)} />
              Make it private (public repositories get unlimited free checks and show your work)
            </label>
            <Button onClick={create} disabled={busy}>
              {busy && <Spinner data-icon="inline-start" />}
              {busy ? "Creating your repository…" : "Create my starter repository"}
            </Button>
          </div>
        )}

        {status.repository && (
          <>
            <div className="flex flex-col gap-2 rounded-lg border bg-muted/30 p-3">
              <a href={status.repository.htmlUrl} target="_blank" rel="noreferrer" className="type-small inline-flex items-center gap-1.5 font-medium hover:underline">
                {status.repository.fullName}
                <ExternalLink className="size-3.5" />
              </a>
              <div className="flex items-center gap-2">
                <code className="type-code min-w-0 flex-1 truncate rounded bg-background px-2 py-1">git clone {status.repository.cloneUrl}</code>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Copy clone command"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(`git clone ${status.repository!.cloneUrl}`);
                      setCopied(true);
                      setTimeout(() => setCopied(false), 1500);
                    } catch {
                      // Clipboard unavailable; the command is visible to copy by hand.
                    }
                  }}
                >
                  {copied ? <CheckCircle2 className="text-success" /> : <Copy />}
                </Button>
              </div>
            </div>

            {checks && checks.status === "NO_RUNS" && (
              <p className="type-small text-muted-foreground">
                Push your first commit and the checks run automatically. Each acceptance criterion starts red: write its test, then the code.
              </p>
            )}
            {checks && checks.status === "UNAVAILABLE" && (
              <p className="type-small text-muted-foreground">GitHub didn&apos;t return the checks just now. Try refreshing in a moment.</p>
            )}

            {checks && checks.steps.length > 0 && (
              <div className="flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="type-label">
                      {checks.criteriaPassed} of {checks.criteriaTotal} criteria passing
                    </span>
                    {running ? (
                      <Badge variant="secondary">Running</Badge>
                    ) : checks.conclusion === "success" ? (
                      <Badge variant="success">All green</Badge>
                    ) : null}
                  </div>
                  <span className="type-small text-muted-foreground">
                    {[checks.branch, checks.commit, checks.updatedAt ? new Date(checks.updatedAt).toLocaleString() : null].filter(Boolean).join(" · ")}
                  </span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden="true">
                  <div
                    className="h-full rounded-full bg-success transition-[width] duration-500"
                    style={{ width: `${checks.criteriaTotal ? (checks.criteriaPassed / checks.criteriaTotal) * 100 : 0}%` }}
                  />
                </div>
                <ul className="flex flex-col divide-y rounded-lg border">
                  {checks.steps.map((s) => (
                    <li key={`${s.kind}-${s.criterion ?? s.name}`} className="flex items-start gap-2.5 px-3 py-2">
                      <StepIcon step={s} />
                      <span className={cn("type-small", s.kind !== "CRITERION" && "text-muted-foreground")}>
                        {s.kind === "CRITERION" ? (
                          <>
                            <span className="font-medium">Criterion {s.criterion}:</span> {s.name}
                          </>
                        ) : (
                          s.name
                        )}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm" onClick={load} disabled={refreshing}>
                <RefreshCw data-icon="inline-start" className={cn(refreshing && "animate-spin")} />
                Refresh checks
              </Button>
              {checks?.runUrl && (
                <a href={checks.runUrl} target="_blank" rel="noreferrer" className={buttonVariants({ variant: "ghost", size: "sm" })}>
                  View the run on GitHub
                  <ExternalLink data-icon="inline-end" />
                </a>
              )}
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}

function StepIcon({ step }: { step: CheckStep }) {
  if (step.conclusion === "success") return <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" aria-label="Passing" />;
  if (step.conclusion === "failure") return <XCircle className="mt-0.5 size-4 shrink-0 text-destructive" aria-label="Failing" />;
  if (step.status === "in_progress" || step.status === "queued") return <Spinner className="mt-0.5 size-4 shrink-0" aria-label="Running" />;
  return <CircleDashed className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-label="Not run" />;
}

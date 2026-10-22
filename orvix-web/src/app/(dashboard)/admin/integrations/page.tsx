"use client";

import { useCallback, useEffect, useState } from "react";
import { PlugZap, RefreshCw, ShieldCheck } from "lucide-react";
import { PageBody, PageHeader } from "@/components/app/PageHeader";
import { AdminNav } from "@/components/admin/AdminChrome";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/Skeleton";
import { Spinner } from "@/components/ui/spinner";
import { ApiError, fetchWithAuth } from "@/lib/api";
import type { IntegrationState, IntegrationStatus } from "@/lib/integrations";
import { sendTestEvent } from "@/lib/monitoring/report";

const STATE_LABEL: Record<IntegrationState, string> = {
  OK: "Working",
  CONFIGURED: "Configured",
  OFF: "Off",
  MISCONFIGURED: "Needs fixing",
  FAILING: "Failing",
};

const STATE_VARIANT: Record<IntegrationState, "success" | "secondary" | "outline" | "destructive" | "alert"> = {
  OK: "success",
  CONFIGURED: "secondary",
  OFF: "outline",
  MISCONFIGURED: "destructive",
  FAILING: "destructive",
};

/** Ready for launch: working or correctly configured. */
const isReady = (s: IntegrationStatus) => s.state === "OK" || s.state === "CONFIGURED";

/**
 * Integration status (administrators only; the API decides access). After plugging in production
 * credentials, this page shows what is on, what is off and what is wrong, and runs real checks
 * against each service. It never shows secret values.
 */
export default function IntegrationsPage() {
  const [api, setApi] = useState<IntegrationStatus[] | null>(null);
  const [web, setWeb] = useState<IntegrationStatus[] | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(() => {
    return fetchWithAuth<IntegrationStatus[]>("/admin/integrations")
      .then((data) => {
        setApi(data);
        // Loaded after the API report, which renews an expired session cookie if needed.
        return fetch("/api/ops/web-status", { cache: "no-store" })
          .then((res) => (res.ok ? res.json() : []))
          .catch(() => [])
          .then(setWeb);
      })
      .catch((err) => {
        if (err instanceof ApiError && err.status === 403) setForbidden(true);
        else setError(err instanceof Error ? err.message : "Failed to load the integration status.");
        setApi([]);
        setWeb([]);
      });
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const replace = (list: "api" | "web", updated: IntegrationStatus) => {
    const set = list === "api" ? setApi : setWeb;
    set((items) => items?.map((i) => (i.key === updated.key ? updated : i)) ?? null);
  };

  const runApi = async (item: IntegrationStatus, action: "check" | "test") => {
    setBusy(item.key + action);
    setError(null);
    try {
      const path = action === "test" ? "/admin/integrations/email/test" : `/admin/integrations/${item.key}/check`;
      replace("api", await fetchWithAuth<IntegrationStatus>(path, { method: "POST" }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "The check failed.");
    } finally {
      setBusy(null);
    }
  };

  const runWebEvent = async (item: IntegrationStatus) => {
    setBusy(item.key + "check");
    try {
      const id = await sendTestEvent();
      replace("web", {
        ...item,
        summary: id
          ? `Sent test event ${id} from this browser. Confirm it appears in Sentry within a minute.`
          : "Error monitoring is not enabled in this build.",
      });
    } catch {
      replace("web", { ...item, state: "FAILING", summary: "The browser could not send the test event (blocked by the network or the Content-Security-Policy?)." });
    } finally {
      setBusy(null);
    }
  };

  const header = (
    <PageHeader
      title="Integrations"
      description="Whether each external service is set up and working. Secrets are never shown here: only which variables hold them."
      actions={
        <Button variant="outline" onClick={() => { setError(null); setApi(null); setWeb(null); load(); }} disabled={busy !== null}>
          <RefreshCw data-icon="inline-start" />
          Refresh
        </Button>
      }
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
            <EmptyDescription>Your account can&apos;t view integration status.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      </PageBody>
    );
  }

  const required = [...(api ?? []), ...(web ?? [])].filter((i) => i.requiredForLaunch);
  const notReady = required.filter((i) => !isReady(i));

  return (
    <PageBody className="max-w-4xl">
      {header}
      <AdminNav />

      {error && (
        <Alert variant="destructive">
          <AlertTitle>Something went wrong</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {api && web && (
        <Alert variant={notReady.length ? "destructive" : "default"}>
          <PlugZap />
          <AlertTitle>
            {notReady.length
              ? `${notReady.length} of ${required.length} launch requirements need attention`
              : `All ${required.length} launch requirements are configured`}
          </AlertTitle>
          <AlertDescription>
            {notReady.length
              ? notReady.map((i) => i.name).join(", ")
              : "Run each live check once after deploying to confirm the real services accept the credentials."}
          </AlertDescription>
        </Alert>
      )}

      <Section title="API" items={api} busy={busy} onCheck={(i) => runApi(i, "check")} onTestEmail={(i) => runApi(i, "test")} />
      <Section title="Web app" items={web} busy={busy} onCheck={runWebEvent} />
    </PageBody>
  );
}

function Section({
  title,
  items,
  busy,
  onCheck,
  onTestEmail,
}: {
  title: string;
  items: IntegrationStatus[] | null;
  busy: string | null;
  onCheck: (item: IntegrationStatus) => void;
  onTestEmail?: (item: IntegrationStatus) => void;
}) {
  return (
    <section className="flex flex-col gap-4" aria-label={title}>
      <h2 className="type-h3">{title}</h2>
      {items === null ? (
        <Skeleton className="h-40 w-full rounded-xl" />
      ) : items.length === 0 ? (
        <p className="type-small text-muted-foreground">Not available.</p>
      ) : (
        items.map((item) => (
          <Card key={item.key} data-integration={item.key}>
            <CardHeader>
              <CardTitle className="flex flex-wrap items-center gap-2">
                {item.name}
                <Badge variant={STATE_VARIANT[item.state]} data-state={item.state}>{STATE_LABEL[item.state]}</Badge>
                {item.requiredForLaunch && <Badge variant="outline">Required for launch</Badge>}
              </CardTitle>
              <CardDescription>{item.summary}</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              {Object.keys(item.details).length > 0 && (
                <dl className="grid grid-cols-1 gap-x-4 gap-y-1 type-small sm:grid-cols-[max-content_1fr]">
                  {Object.entries(item.details).map(([k, v]) => (
                    <div key={k} className="contents">
                      <dt className="text-muted-foreground">{k}</dt>
                      <dd className="min-w-0 break-all font-mono">{v}</dd>
                    </div>
                  ))}
                </dl>
              )}
              <div className="flex flex-wrap gap-1.5">
                {item.envVars.map((v) => (
                  <code key={v} className="rounded bg-muted px-1.5 py-0.5 text-xs">{v}</code>
                ))}
              </div>
              {(item.liveCheck || (item.key === "email" && onTestEmail)) && (
                <div className="flex flex-wrap justify-end gap-2">
                  {item.key === "email" && onTestEmail && (
                    <Button variant="outline" onClick={() => onTestEmail(item)} disabled={busy !== null || item.state === "OFF"}>
                      {busy === item.key + "test" && <Spinner data-icon="inline-start" />}
                      Send test email to me
                    </Button>
                  )}
                  {item.liveCheck && (
                    <Button onClick={() => onCheck(item)} disabled={busy !== null || item.state === "OFF"}>
                      {busy === item.key + "check" && <Spinner data-icon="inline-start" />}
                      {item.key === "web_error_monitoring" ? "Send test event" : "Run live check"}
                    </Button>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        ))
      )}
    </section>
  );
}

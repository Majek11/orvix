"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, EyeOff } from "lucide-react";
import { PageBody, PageHeader } from "@/components/app/PageHeader";
import { AdminForbidden } from "@/components/admin/AdminChrome";
import { EditorActionBar } from "@/components/admin/content/EditorActionBar";
import { AddButton, move, PickField, Row, TextField } from "@/components/admin/content/EditorFields";
import { PublicationBadge } from "@/components/admin/content/PublicationBadge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/Skeleton";
import { Textarea } from "@/components/ui/textarea";
import { ApiError } from "@/lib/api";
import {
  humanEnum,
  incidentApi,
  type IncidentDetail,
  type IncidentFields,
  type IncidentOptions,
  type Publication,
} from "@/lib/contentApi";

const EMPTY: IncidentFields = {
  companyId: null,
  productId: null,
  title: "",
  incidentType: null,
  severity: "SEV_2",
  symptoms: "",
  impact: "",
  expectedRootCause: "",
  validMitigation: "",
  learningObjectives: "",
  permanentFixTicketId: null,
  evidence: [{ evidenceType: "METRICS", title: "", content: "" }],
};

/** Create (no incidentId) or edit a production incident. Drafts may be incomplete; publishing is checked server-side. */
export function IncidentEditor({ incidentId }: { incidentId?: string }) {
  const [options, setOptions] = useState<IncidentOptions | null>(null);
  const [fields, setFields] = useState<IncidentFields>(EMPTY);
  const [saved, setSaved] = useState<IncidentDetail | null>(null);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const load = useCallback((d: IncidentDetail) => {
    setSaved(d);
    setFields({
      companyId: d.companyId,
      productId: d.productId,
      title: d.title ?? "",
      incidentType: d.incidentType,
      severity: d.severity,
      symptoms: d.symptoms ?? "",
      impact: d.impact ?? "",
      expectedRootCause: d.expectedRootCause ?? "",
      validMitigation: d.validMitigation ?? "",
      learningObjectives: d.learningObjectives ?? "",
      permanentFixTicketId: d.permanentFixTicketId,
      evidence: d.evidence,
    });
    setDirty(false);
  }, []);

  useEffect(() => {
    let cancelled = false;
    Promise.all([incidentApi.options(), incidentId ? incidentApi.get(incidentId) : Promise.resolve(null)])
      .then(([o, d]) => {
        if (cancelled) return;
        setOptions(o);
        if (d) load(d);
      })
      .catch((err) => {
        if (cancelled) return;
        if (err instanceof ApiError && err.status === 403) setForbidden(true);
        else setLoadError(err instanceof Error ? err.message : "Couldn't load the incident.");
      });
    return () => {
      cancelled = true;
    };
  }, [incidentId, load]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const set = <K extends keyof IncidentFields>(key: K, value: IncidentFields[K]) => {
    setFields((f) => ({ ...f, [key]: value }));
    setDirty(true);
    setNotice(null);
    setError(null);
  };

  const company = options?.companies.find((c) => c.id === fields.companyId) ?? null;
  const usedTypes = new Set(fields.evidence.map((e) => e.evidenceType));
  const unusedType = options?.evidenceTypes.find((t) => !usedTypes.has(t)) ?? null;

  const items = useMemo(
    () => ({
      companies: (options?.companies ?? []).map((c) => ({ label: c.name, value: c.id })),
      products: [{ label: "None", value: null }, ...(company?.products ?? []).map((p) => ({ label: p.label, value: p.id }))],
      tickets: [{ label: "None", value: null }, ...(company?.tickets ?? []).map((t) => ({ label: t.label, value: t.id }))],
      incidentTypes: (options?.incidentTypes ?? []).map((t) => ({ label: humanEnum(t), value: t })),
      severities: (options?.severities ?? []).map((t) => ({ label: humanEnum(t), value: t })),
      evidenceTypes: (options?.evidenceTypes ?? []).map((t) => ({ label: humanEnum(t), value: t })),
    }),
    [options, company]
  );

  const save = async (): Promise<IncidentDetail> => {
    const result = saved ? await incidentApi.update(saved.id, fields) : await incidentApi.create(fields);
    load(result);
    // Update the address in place: a route change would remount the editor and drop what's on screen.
    if (!saved) window.history.replaceState(null, "", `/admin/content/incidents/${result.id}`);
    return result;
  };

  const run = async (action: () => Promise<unknown>, done: string) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await action();
      setNotice(done);
    } catch (err) {
      setError(err instanceof Error ? err.message : "That didn't work.");
    } finally {
      setBusy(false);
    }
  };

  const changePublication = async (to: Publication) => {
    if (!saved) return;
    load(await incidentApi.setPublication(saved.id, to));
    setNotice(to === "ARCHIVED" ? "Archived. Nobody new can start it; open investigations carry on." : "Moved back to draft.");
  };

  const setEvidence = (i: number, patch: Partial<IncidentFields["evidence"][number]>) =>
    set("evidence", fields.evidence.map((e, j) => (j === i ? { ...e, ...patch } : e)));

  const back = (
    <Link href="/admin/content/incidents" className="type-small inline-flex w-fit items-center gap-1 text-muted-foreground hover:text-foreground">
      <ArrowLeft className="size-3.5" /> Incidents
    </Link>
  );

  if (forbidden) {
    return (
      <PageBody className="max-w-3xl">
        {back}
        <AdminForbidden />
      </PageBody>
    );
  }
  if (loadError) {
    return (
      <PageBody className="max-w-3xl">
        {back}
        <Alert variant="destructive">
          <AlertTitle>The incident couldn&apos;t be loaded</AlertTitle>
          <AlertDescription>{loadError}</AlertDescription>
        </Alert>
      </PageBody>
    );
  }
  if (!options || (incidentId && !saved)) {
    return (
      <PageBody className="max-w-3xl">
        {back}
        <Skeleton className="h-10 w-2/3" />
        <Skeleton className="h-96 w-full rounded-xl" />
      </PageBody>
    );
  }

  const publication = saved?.publication ?? "DRAFT";
  const started = saved?.started ?? 0;

  return (
    <PageBody className="max-w-3xl pb-28">
      {back}
      <PageHeader
        title={saved ? saved.title || "Untitled incident" : "New incident"}
        description={
          saved
            ? started === 0
              ? "No engineer has started it yet."
              : `${started} engineer${started === 1 ? " has" : "s have"} started it.`
            : "Saved as a draft first. Only admins see drafts."
        }
        actions={<PublicationBadge publication={publication} />}
      />

      {publication === "PUBLISHED" && started > 0 && (
        <Alert>
          <AlertTitle>Engineers are investigating this incident</AlertTitle>
          <AlertDescription>
            Evidence and the answer key update for them as soon as you save. Fix mistakes freely; avoid changing what actually
            went wrong.
          </AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Where it happens</CardTitle>
          <CardDescription>The company and product that are on fire, the kind of failure, and how bad it is.</CardDescription>
        </CardHeader>
        <CardContent>
          <FieldGroup className="grid gap-4 sm:grid-cols-2">
            <PickField
              id="company"
              label="Company"
              items={items.companies}
              value={fields.companyId}
              onChange={(v) => {
                setFields((f) => ({ ...f, companyId: v, productId: null, permanentFixTicketId: null }));
                setDirty(true);
                setError(null);
              }}
            />
            <PickField id="product" label="Product (optional)" items={items.products} value={fields.productId} disabled={!company} onChange={(v) => set("productId", v)} />
            <PickField id="type" label="Kind of incident" items={items.incidentTypes} value={fields.incidentType} onChange={(v) => set("incidentType", v)} />
            <PickField id="severity" label="Severity" items={items.severities} value={fields.severity} onChange={(v) => set("severity", v)} />
          </FieldGroup>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>What engineers see first</CardTitle>
          <CardDescription>The alert as it lands: what&apos;s broken and who&apos;s hurting. Don&apos;t give the cause away here.</CardDescription>
        </CardHeader>
        <CardContent>
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="title">Title</FieldLabel>
              <Input id="title" maxLength={255} placeholder="Checkout returning 502s at peak" value={fields.title} onChange={(e) => set("title", e.target.value)} />
            </Field>
            <TextField id="symptoms" label="Symptoms" rows={4} hint="What monitoring and customers report." value={fields.symptoms} onChange={(v) => set("symptoms", v)} />
            <TextField id="impact" label="Customer impact" rows={3} hint="Who is affected and how badly." value={fields.impact} onChange={(v) => set("impact", v)} />
          </FieldGroup>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Evidence</CardTitle>
          <CardDescription>
            What engineers dig through: metrics, logs, deploy history. Each kind gets its own tab, so each appears once. Shown in a
            monospaced pane exactly as written.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-5">
          {fields.evidence.map((e, i) => (
            <Row
              key={i}
              index={i}
              count={fields.evidence.length}
              label={`Evidence ${i + 1}`}
              onMove={(to) => set("evidence", move(fields.evidence, i, to))}
              onRemove={() => set("evidence", fields.evidence.filter((_, j) => j !== i))}
            >
              <div className="flex flex-col gap-2">
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Select items={items.evidenceTypes} value={e.evidenceType} onValueChange={(v) => setEvidence(i, { evidenceType: v as string })}>
                    <SelectTrigger className="sm:w-52" aria-label={`Evidence ${i + 1} kind`}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        {items.evidenceTypes.map((t) => (
                          <SelectItem key={t.value} value={t.value} disabled={t.value !== e.evidenceType && usedTypes.has(t.value)}>
                            {t.label}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                  <Input aria-label={`Evidence ${i + 1} title`} placeholder="Payment service logs" value={e.title} onChange={(ev) => setEvidence(i, { title: ev.target.value })} />
                </div>
                <Textarea
                  aria-label={`Evidence ${i + 1} content`}
                  rows={8}
                  className="font-mono text-[13px]"
                  placeholder={"2026-10-23T19:02:11Z ERROR pool exhausted (active=10, max=10)"}
                  value={e.content}
                  onChange={(ev) => setEvidence(i, { content: ev.target.value })}
                />
              </div>
            </Row>
          ))}
          {unusedType ? (
            <AddButton onClick={() => set("evidence", [...fields.evidence, { evidenceType: unusedType, title: "", content: "" }])}>Add evidence</AddButton>
          ) : (
            <p className="type-small text-muted-foreground">Every kind of evidence is used.</p>
          )}
        </CardContent>
      </Card>

      <Card className="border-dashed bg-muted/40">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <EyeOff className="size-4 text-muted-foreground" />
            Answer key — hidden from engineers
          </CardTitle>
          <CardDescription>
            Engineers never see this. The AI mentor coaches towards it without giving it away, and reviewers compare the write-up
            against it.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <FieldGroup>
            <TextField id="rootcause" label="What actually went wrong" rows={4} hint="The real root cause." value={fields.expectedRootCause} onChange={(v) => set("expectedRootCause", v)} />
            <TextField id="mitigation" label="A valid mitigation" rows={3} hint="What stops the bleeding now." value={fields.validMitigation} onChange={(v) => set("validMitigation", v)} />
            <TextField
              id="objectives"
              label="Learning goals (optional)"
              rows={3}
              hint="What a good investigation teaches."
              value={fields.learningObjectives}
              onChange={(v) => set("learningObjectives", v)}
            />
            <PickField
              id="followup"
              label="Follow-up ticket for the permanent fix (optional)"
              items={items.tickets}
              value={fields.permanentFixTicketId}
              disabled={!company}
              onChange={(v) => set("permanentFixTicketId", v)}
            />
          </FieldGroup>
        </CardContent>
      </Card>

      <EditorActionBar
        publication={publication}
        isSaved={Boolean(saved)}
        dirty={dirty}
        busy={busy}
        notice={notice}
        error={error}
        noun="incident"
        unpublishDescription="Nobody new can start it. Engineers already investigating can finish."
        archiveDescription="It disappears from the incident list and nobody new can start it. Open investigations carry on and keep their write-ups."
        onSave={() => run(save, publication === "PUBLISHED" ? "Saved. Engineers see the change now." : "Draft saved.")}
        onPublish={() =>
          run(async () => {
            const d = dirty || !saved ? await save() : saved;
            load(await incidentApi.setPublication(d.id, "PUBLISHED"));
          }, "Published. Engineers can start investigating it now.")
        }
        onChangePublication={changePublication}
      />
    </PageBody>
  );
}

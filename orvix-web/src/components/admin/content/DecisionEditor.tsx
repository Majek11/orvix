"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { PageBody, PageHeader } from "@/components/app/PageHeader";
import { AdminForbidden } from "@/components/admin/AdminChrome";
import { EditorActionBar } from "@/components/admin/content/EditorActionBar";
import { AddButton, move, PickField, Row, TextField } from "@/components/admin/content/EditorFields";
import { PublicationBadge } from "@/components/admin/content/PublicationBadge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/Skeleton";
import { Textarea } from "@/components/ui/textarea";
import { ApiError } from "@/lib/api";
import {
  decisionApi,
  humanEnum,
  type DecisionDetail,
  type DecisionFields,
  type DecisionOptions,
  type Publication,
} from "@/lib/contentApi";

const EMPTY: DecisionFields = {
  companyId: null,
  title: "",
  category: "ARCHITECTURE",
  difficulty: "INTERMEDIATE",
  industry: "",
  businessContext: "",
  engineeringContext: "",
  problem: "",
  currentArchitecture: "",
  constraints: "",
  availableEvidence: "",
  options: [
    { id: null, label: "", summary: "" },
    { id: null, label: "", summary: "" },
  ],
  affectedSystems: "",
  relevantCompetencies: "",
};

/** Create (no decisionId) or edit an architecture decision scenario. */
export function DecisionEditor({ decisionId }: { decisionId?: string }) {
  const [options, setOptions] = useState<DecisionOptions | null>(null);
  const [fields, setFields] = useState<DecisionFields>(EMPTY);
  const [saved, setSaved] = useState<DecisionDetail | null>(null);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const load = useCallback((d: DecisionDetail) => {
    setSaved(d);
    setFields({
      companyId: d.companyId,
      title: d.title ?? "",
      category: d.category,
      difficulty: d.difficulty,
      industry: d.industry ?? "",
      businessContext: d.businessContext ?? "",
      engineeringContext: d.engineeringContext ?? "",
      problem: d.problem ?? "",
      currentArchitecture: d.currentArchitecture ?? "",
      constraints: d.constraints ?? "",
      availableEvidence: d.availableEvidence ?? "",
      options: d.options.length ? d.options : EMPTY.options,
      affectedSystems: d.affectedSystems ?? "",
      relevantCompetencies: d.relevantCompetencies ?? "",
    });
    setDirty(false);
  }, []);

  useEffect(() => {
    let cancelled = false;
    Promise.all([decisionApi.options(), decisionId ? decisionApi.get(decisionId) : Promise.resolve(null)])
      .then(([o, d]) => {
        if (cancelled) return;
        setOptions(o);
        if (d) load(d);
      })
      .catch((err) => {
        if (cancelled) return;
        if (err instanceof ApiError && err.status === 403) setForbidden(true);
        else setLoadError(err instanceof Error ? err.message : "Couldn't load the decision scenario.");
      });
    return () => {
      cancelled = true;
    };
  }, [decisionId, load]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const set = <K extends keyof DecisionFields>(key: K, value: DecisionFields[K]) => {
    setFields((f) => ({ ...f, [key]: value }));
    setDirty(true);
    setNotice(null);
    setError(null);
  };

  const items = useMemo(
    () => ({
      companies: [{ label: "All companies", value: null }, ...(options?.companies ?? []).map((c) => ({ label: c.label, value: c.id }))],
      categories: (options?.categories ?? []).map((c) => ({ label: humanEnum(c), value: c })),
      difficulties: (options?.difficulties ?? []).map((c) => ({ label: humanEnum(c), value: c })),
    }),
    [options]
  );

  const save = async (): Promise<DecisionDetail> => {
    const result = saved ? await decisionApi.update(saved.id, fields) : await decisionApi.create(fields);
    load(result);
    // Update the address in place: a route change would remount the editor and drop what's on screen.
    if (!saved) window.history.replaceState(null, "", `/admin/content/decisions/${result.id}`);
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
    load(await decisionApi.setPublication(saved.id, to));
    setNotice(to === "ARCHIVED" ? "Archived. Engineers who wrote an ADR for it keep it." : "Moved back to draft.");
  };

  const setOption = (i: number, patch: Partial<DecisionFields["options"][number]>) =>
    set("options", fields.options.map((o, j) => (j === i ? { ...o, ...patch } : o)));

  const back = (
    <Link href="/admin/content/decisions" className="type-small inline-flex w-fit items-center gap-1 text-muted-foreground hover:text-foreground">
      <ArrowLeft className="size-3.5" /> Decisions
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
          <AlertTitle>The decision scenario couldn&apos;t be loaded</AlertTitle>
          <AlertDescription>{loadError}</AlertDescription>
        </Alert>
      </PageBody>
    );
  }
  if (!options || (decisionId && !saved)) {
    return (
      <PageBody className="max-w-3xl">
        {back}
        <Skeleton className="h-10 w-2/3" />
        <Skeleton className="h-96 w-full rounded-xl" />
      </PageBody>
    );
  }

  const publication = saved?.publication ?? "DRAFT";
  const proposals = saved?.proposals ?? 0;

  return (
    <PageBody className="max-w-3xl pb-28">
      {back}
      <PageHeader
        title={saved ? saved.title || "Untitled decision" : "New decision"}
        description={
          saved
            ? proposals === 0
              ? "No engineer has written an ADR for it yet."
              : `${proposals} engineer${proposals === 1 ? " has" : "s have"} written an ADR for it.`
            : "Saved as a draft first. Only admins see drafts."
        }
        actions={<PublicationBadge publication={publication} />}
      />

      {publication === "PUBLISHED" && proposals > 0 && (
        <Alert>
          <AlertTitle>Engineers have written ADRs for this decision</AlertTitle>
          <AlertDescription>
            Their ADRs answer the current situation. Fix mistakes freely, but write a new scenario rather than changing the problem.
          </AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Setting</CardTitle>
          <CardDescription>Where the decision is made and how senior it is. &quot;All companies&quot; shows it to every engineer.</CardDescription>
        </CardHeader>
        <CardContent>
          <FieldGroup className="grid gap-4 sm:grid-cols-2">
            <PickField id="company" label="Company" items={items.companies} value={fields.companyId} onChange={(v) => set("companyId", v)} />
            <PickField id="category" label="Category" items={items.categories} value={fields.category} onChange={(v) => set("category", v)} />
            <PickField id="difficulty" label="Level" items={items.difficulties} value={fields.difficulty} onChange={(v) => set("difficulty", v)} />
            <Field>
              <FieldLabel htmlFor="industry">Industry (optional)</FieldLabel>
              <Input id="industry" placeholder="FinTech" value={fields.industry} onChange={(e) => set("industry", e.target.value)} />
            </Field>
          </FieldGroup>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>The situation</CardTitle>
          <CardDescription>What the engineer reads before writing their ADR. Shown as written, line breaks included.</CardDescription>
        </CardHeader>
        <CardContent>
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="title">Title</FieldLabel>
              <Input id="title" maxLength={255} placeholder="Scaling transaction processing" value={fields.title} onChange={(e) => set("title", e.target.value)} />
            </Field>
            <TextField id="business" label="Business context" rows={4} hint="What the company needs and why now." value={fields.businessContext} onChange={(v) => set("businessContext", v)} />
            <TextField id="engineering" label="Engineering context" rows={4} hint="How the system works today." value={fields.engineeringContext} onChange={(v) => set("engineeringContext", v)} />
            <TextField id="problem" label="The problem" rows={3} hint="The decision that has to be made." value={fields.problem} onChange={(v) => set("problem", v)} />
            <TextField id="constraints" label="Constraints" rows={3} hint="Budget, compliance, deadlines, what can't change." value={fields.constraints} onChange={(v) => set("constraints", v)} />
          </FieldGroup>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Technical detail (optional)</CardTitle>
          <CardDescription>Shown in a monospaced block, exactly as written.</CardDescription>
        </CardHeader>
        <CardContent>
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="architecture">Current architecture</FieldLabel>
              <Textarea
                id="architecture"
                rows={4}
                className="font-mono text-[13px]"
                placeholder="API Gateway → Payment Service → PostgreSQL"
                value={fields.currentArchitecture}
                onChange={(e) => set("currentArchitecture", e.target.value)}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="evidence">Evidence and numbers</FieldLabel>
              <Textarea
                id="evidence"
                rows={4}
                className="font-mono text-[13px]"
                placeholder="P95 latency: 480ms. Target: <200ms. DB CPU: 82%."
                value={fields.availableEvidence}
                onChange={(e) => set("availableEvidence", e.target.value)}
              />
            </Field>
          </FieldGroup>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Suggested options</CardTitle>
          <CardDescription>Starting points engineers can weigh. They may pick one or propose their own. Optional.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {fields.options.map((o, i) => (
            <Row
              key={i}
              index={i}
              count={fields.options.length}
              label={`Option ${i + 1}`}
              onMove={(to) => set("options", move(fields.options, i, to))}
              onRemove={() => set("options", fields.options.filter((_, j) => j !== i))}
            >
              <div className="flex flex-col gap-2">
                <Input aria-label={`Option ${i + 1} name`} placeholder="Introduce an async settlement queue" value={o.label} onChange={(e) => setOption(i, { label: e.target.value })} />
                <Textarea
                  aria-label={`Option ${i + 1} summary`}
                  rows={2}
                  placeholder="Decouple charge acceptance from settlement"
                  value={o.summary}
                  onChange={(e) => setOption(i, { summary: e.target.value })}
                />
              </div>
            </Row>
          ))}
          <AddButton onClick={() => set("options", [...fields.options, { id: null, label: "", summary: "" }])}>Add option</AddButton>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Tags</CardTitle>
          <CardDescription>Shown on the scenario. Separate with commas.</CardDescription>
        </CardHeader>
        <CardContent>
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="systems">Affected systems</FieldLabel>
              <Input id="systems" placeholder="Payment Service, Ledger" value={fields.affectedSystems} onChange={(e) => set("affectedSystems", e.target.value)} />
            </Field>
            <Field>
              <FieldLabel htmlFor="skills">Skills it exercises</FieldLabel>
              <Input id="skills" placeholder="System design, trade-off reasoning" value={fields.relevantCompetencies} onChange={(e) => set("relevantCompetencies", e.target.value)} />
              <FieldDescription>Saved as keys, e.g. &quot;trade-off reasoning&quot; becomes TRADE_OFF_REASONING.</FieldDescription>
            </Field>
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
        noun="decision"
        unpublishDescription="Engineers stop seeing it. Anyone who wrote an ADR for it keeps it."
        archiveDescription="It disappears for engineers who haven't written an ADR and takes no new ones. Existing ADRs and their reviews are kept."
        onSave={() => run(save, publication === "PUBLISHED" ? "Saved. Engineers see the change now." : "Draft saved.")}
        onPublish={() =>
          run(async () => {
            const d = dirty || !saved ? await save() : saved;
            load(await decisionApi.setPublication(d.id, "PUBLISHED"));
          }, "Published. Engineers can write an ADR for it now.")
        }
        onChangePublication={changePublication}
      />
    </PageBody>
  );
}

"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowDown, ArrowLeft, ArrowUp, Plus, Trash2 } from "lucide-react";
import { PageBody, PageHeader } from "@/components/app/PageHeader";
import { AdminForbidden, ConfirmAction } from "@/components/admin/AdminChrome";
import { PublicationBadge } from "@/components/admin/content/PublicationBadge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/Skeleton";
import { Textarea } from "@/components/ui/textarea";
import { ApiError } from "@/lib/api";
import {
  contentApi,
  humanEnum,
  type Publication,
  type TicketDetail,
  type TicketFields,
  type TicketOptions,
} from "@/lib/contentApi";

const EMPTY: TicketFields = {
  sprintId: null,
  repositoryId: null,
  categoryId: null,
  title: "",
  description: "",
  businessContext: "",
  engineeringContext: "",
  requirements: "",
  estimatedMinutes: 60,
  difficulty: "INTERMEDIATE",
  sequence: null,
  acceptanceCriteria: [""],
  notes: [],
  completionRequirements: [{ requirementType: "PULL_REQUEST", description: "Open a pull request against main." }],
};

type Dialog = "unpublish" | "archive" | null;

/** Create (no ticketId) or edit a sprint ticket. Drafts may be incomplete; publishing is checked server-side. */
export function TicketEditor({ ticketId }: { ticketId?: string }) {
  const [options, setOptions] = useState<TicketOptions | null>(null);
  const [fields, setFields] = useState<TicketFields>(EMPTY);
  const [companyId, setCompanyId] = useState<string | null>(null);
  const [teamId, setTeamId] = useState<string | null>(null);
  const [saved, setSaved] = useState<TicketDetail | null>(null);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const load = useCallback((t: TicketDetail) => {
    setSaved(t);
    setCompanyId(t.companyId);
    setTeamId(t.teamId);
    setFields({
      sprintId: t.sprintId,
      repositoryId: t.repositoryId,
      categoryId: t.categoryId,
      title: t.title ?? "",
      description: t.description ?? "",
      businessContext: t.businessContext ?? "",
      engineeringContext: t.engineeringContext ?? "",
      requirements: t.requirements ?? "",
      estimatedMinutes: t.estimatedMinutes,
      difficulty: t.difficulty,
      sequence: t.sequence,
      acceptanceCriteria: t.acceptanceCriteria.length ? t.acceptanceCriteria : [""],
      notes: t.notes,
      completionRequirements: t.completionRequirements,
    });
    setDirty(false);
  }, []);

  useEffect(() => {
    let cancelled = false;
    Promise.all([contentApi.ticketOptions(), ticketId ? contentApi.ticket(ticketId) : Promise.resolve(null)])
      .then(([o, t]) => {
        if (cancelled) return;
        setOptions(o);
        if (t) load(t);
      })
      .catch((err) => {
        if (cancelled) return;
        if (err instanceof ApiError && err.status === 403) setForbidden(true);
        else setLoadError(err instanceof Error ? err.message : "Couldn't load the ticket.");
      });
    return () => {
      cancelled = true;
    };
  }, [ticketId, load]);

  // Leaving with unsaved edits asks first.
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);


  const set = <K extends keyof TicketFields>(key: K, value: TicketFields[K]) => {
    setFields((f) => ({ ...f, [key]: value }));
    setDirty(true);
    setNotice(null);
  };

  const company = options?.companies.find((c) => c.id === companyId) ?? null;
  const team = company?.teams.find((t) => t.id === teamId) ?? null;

  const items = useMemo(
    () => ({
      companies: (options?.companies ?? []).map((c) => ({ label: c.name, value: c.id })),
      teams: (company?.teams ?? []).map((t) => ({ label: t.name, value: t.id })),
      sprints: (team?.sprints ?? []).map((s) => ({ label: s.label, value: s.id })),
      repositories: (company?.repositories ?? []).map((r) => ({
        label: [r.name, [r.language, r.framework].filter(Boolean).join(", ")].filter(Boolean).join(" · "),
        value: r.id,
      })),
      categories: (options?.categories ?? []).map((c) => ({ label: c.label, value: c.id })),
      difficulties: (options?.difficulties ?? []).map((d) => ({ label: humanEnum(d), value: d })),
      requirementTypes: (options?.requirementTypes ?? []).map((d) => ({ label: humanEnum(d), value: d })),
    }),
    [options, company, team]
  );

  const save = async (): Promise<TicketDetail> => {
    const body = { ...fields, acceptanceCriteria: fields.acceptanceCriteria.filter((c) => c.trim()) };
    const result = saved ? await contentApi.updateTicket(saved.id, body) : await contentApi.createTicket(body);
    load(result);
    // Update the address in place: a route change would remount the editor and drop what's on screen.
    if (!saved) window.history.replaceState(null, "", `/admin/content/tickets/${result.id}`);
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

  const publish = () =>
    run(async () => {
      const t = dirty || !saved ? await save() : saved;
      load(await contentApi.setTicketPublication(t.id, "PUBLISHED"));
    }, "Published. Engineers at this company can now receive it.");

  const changePublication = async (to: Publication) => {
    if (!saved) return;
    load(await contentApi.setTicketPublication(saved.id, to));
    setNotice(to === "ARCHIVED" ? "Archived. Nobody new gets it; anyone mid-ticket can finish." : "Moved back to draft.");
  };

  const back = (
    <Link href="/admin/content" className="type-small inline-flex w-fit items-center gap-1 text-muted-foreground hover:text-foreground">
      <ArrowLeft className="size-3.5" /> Content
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
          <AlertTitle>The ticket couldn&apos;t be loaded</AlertTitle>
          <AlertDescription>{loadError}</AlertDescription>
        </Alert>
      </PageBody>
    );
  }
  if (!options || (ticketId && !saved)) {
    return (
      <PageBody className="max-w-3xl">
        {back}
        <Skeleton className="h-10 w-2/3" />
        <Skeleton className="h-96 w-full rounded-xl" />
      </PageBody>
    );
  }

  const publication = saved?.publication ?? "DRAFT";

  return (
    <PageBody className="max-w-3xl pb-28">
      {back}
      <PageHeader
        title={saved ? saved.title || "Untitled ticket" : "New ticket"}
        description={
          saved
            ? `${saved.startedBy === 0 ? "No engineer has started it yet." : `${saved.startedBy} engineer${saved.startedBy === 1 ? " has" : "s have"} started it.`}`
            : "Saved as a draft first. Only admins see drafts."
        }
        actions={<PublicationBadge publication={publication} />}
      />

      {publication === "PUBLISHED" && (saved?.startedBy ?? 0) > 0 && (
        <Alert>
          <AlertTitle>This ticket is live</AlertTitle>
          <AlertDescription>
            Changes reach engineers working on it as soon as you save. Fix mistakes freely; avoid changing what &quot;done&quot; means
            for someone halfway through.
          </AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Where it happens</CardTitle>
          <CardDescription>The company, team and sprint the engineer joins for this ticket, and the codebase they work in.</CardDescription>
        </CardHeader>
        <CardContent>
          <FieldGroup className="grid gap-4 sm:grid-cols-2">
            <PickField
              id="company"
              label="Company"
              items={items.companies}
              value={companyId}
              onChange={(v) => {
                setCompanyId(v);
                setTeamId(null);
                setFields((f) => ({ ...f, sprintId: null, repositoryId: null }));
                setDirty(true);
              }}
            />
            <PickField
              id="team"
              label="Team"
              items={items.teams}
              value={teamId}
              disabled={!company}
              onChange={(v) => {
                setTeamId(v);
                setFields((f) => ({ ...f, sprintId: null }));
                setDirty(true);
              }}
            />
            <PickField
              id="sprint"
              label="Sprint"
              items={items.sprints}
              value={fields.sprintId}
              disabled={!team}
              empty={team && items.sprints.length === 0 ? "This team has no sprints" : undefined}
              onChange={(v) => set("sprintId", v)}
            />
            <PickField
              id="repository"
              label="Repository"
              items={items.repositories}
              value={fields.repositoryId}
              disabled={!company}
              onChange={(v) => set("repositoryId", v)}
            />
            <PickField id="category" label="Kind of work" items={items.categories} value={fields.categoryId} onChange={(v) => set("categoryId", v)} />
            <PickField
              id="difficulty"
              label="Difficulty"
              items={items.difficulties}
              value={fields.difficulty}
              onChange={(v) => set("difficulty", v ?? "INTERMEDIATE")}
            />
            <Field>
              <FieldLabel htmlFor="minutes">Estimated time (minutes)</FieldLabel>
              <Input
                id="minutes"
                type="number"
                min={5}
                max={2400}
                value={fields.estimatedMinutes}
                onChange={(e) => set("estimatedMinutes", Number(e.target.value))}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="sequence">Order</FieldLabel>
              <Input
                id="sequence"
                type="number"
                placeholder="Last"
                value={fields.sequence ?? ""}
                onChange={(e) => set("sequence", e.target.value === "" ? null : Number(e.target.value))}
              />
              <FieldDescription>Lower numbers are handed out first. Leave empty to add it after the company&apos;s other tickets.</FieldDescription>
            </Field>
          </FieldGroup>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>The brief</CardTitle>
          <CardDescription>What the engineer reads first. Text appears as written, line breaks included.</CardDescription>
        </CardHeader>
        <CardContent>
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="title">Title</FieldLabel>
              <Input id="title" maxLength={255} value={fields.title} placeholder="TASK-310: Make refunds idempotent" onChange={(e) => set("title", e.target.value)} />
            </Field>
            <TextField id="description" label="Summary" rows={2} hint="One or two sentences: what's wrong or what's needed." value={fields.description} onChange={(v) => set("description", v)} />
            <TextField
              id="business"
              label="Business context"
              hint="Why it matters to customers or the company."
              value={fields.businessContext}
              onChange={(v) => set("businessContext", v)}
            />
            <TextField
              id="engineering"
              label="Engineering context"
              hint="How the system works today, and where the problem lives."
              value={fields.engineeringContext}
              onChange={(v) => set("engineeringContext", v)}
            />
            <TextField id="requirements" label="Requirements" hint="What the change must do." value={fields.requirements} onChange={(v) => set("requirements", v)} />
          </FieldGroup>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Acceptance criteria</CardTitle>
          <CardDescription>The checks a reviewer uses to call it done. Engineers tick them off as they go.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {fields.acceptanceCriteria.map((c, i) => (
            <Row
              key={i}
              index={i}
              count={fields.acceptanceCriteria.length}
              label={`Criterion ${i + 1}`}
              onMove={(to) => set("acceptanceCriteria", move(fields.acceptanceCriteria, i, to))}
              onRemove={() => set("acceptanceCriteria", fields.acceptanceCriteria.filter((_, j) => j !== i))}
            >
              <Textarea
                aria-label={`Criterion ${i + 1}`}
                rows={2}
                value={c}
                onChange={(e) => set("acceptanceCriteria", fields.acceptanceCriteria.map((x, j) => (j === i ? e.target.value : x)))}
              />
            </Row>
          ))}
          <AddButton onClick={() => set("acceptanceCriteria", [...fields.acceptanceCriteria, ""])}>Add criterion</AddButton>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Engineering notes</CardTitle>
          <CardDescription>Hints from teammates, signed with their role. Optional.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {fields.notes.map((n, i) => (
            <Row
              key={i}
              index={i}
              count={fields.notes.length}
              label={`Note ${i + 1}`}
              onMove={(to) => set("notes", move(fields.notes, i, to))}
              onRemove={() => set("notes", fields.notes.filter((_, j) => j !== i))}
            >
              <div className="flex flex-col gap-2">
                <Input
                  aria-label={`Note ${i + 1} author role`}
                  placeholder="Staff Engineer"
                  value={n.authorRole ?? ""}
                  onChange={(e) => set("notes", fields.notes.map((x, j) => (j === i ? { ...x, authorRole: e.target.value } : x)))}
                />
                <Textarea
                  aria-label={`Note ${i + 1}`}
                  rows={2}
                  value={n.content}
                  onChange={(e) => set("notes", fields.notes.map((x, j) => (j === i ? { ...x, content: e.target.value } : x)))}
                />
              </div>
            </Row>
          ))}
          <AddButton onClick={() => set("notes", [...fields.notes, { authorRole: "", content: "" }])}>Add note</AddButton>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Completion requirements</CardTitle>
          <CardDescription>What the engineer hands in, e.g. a pull request with passing tests.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {fields.completionRequirements.map((r, i) => (
            <Row
              key={i}
              index={i}
              count={fields.completionRequirements.length}
              label={`Requirement ${i + 1}`}
              onMove={(to) => set("completionRequirements", move(fields.completionRequirements, i, to))}
              onRemove={() => set("completionRequirements", fields.completionRequirements.filter((_, j) => j !== i))}
            >
              <div className="flex flex-col gap-2 sm:flex-row">
                <Select
                  items={items.requirementTypes}
                  value={r.requirementType}
                  onValueChange={(v) =>
                    set("completionRequirements", fields.completionRequirements.map((x, j) => (j === i ? { ...x, requirementType: v as string } : x)))
                  }
                >
                  <SelectTrigger className="sm:w-52" aria-label={`Requirement ${i + 1} type`}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      {items.requirementTypes.map((t) => (
                        <SelectItem key={t.value} value={t.value}>
                          {t.label}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
                <Input
                  aria-label={`Requirement ${i + 1}`}
                  value={r.description}
                  onChange={(e) =>
                    set("completionRequirements", fields.completionRequirements.map((x, j) => (j === i ? { ...x, description: e.target.value } : x)))
                  }
                />
              </div>
            </Row>
          ))}
          <AddButton
            onClick={() => set("completionRequirements", [...fields.completionRequirements, { requirementType: "PULL_REQUEST", description: "" }])}
          >
            Add requirement
          </AddButton>
        </CardContent>
      </Card>

      {/* Action bar: stays in reach while editing a long ticket. */}
      <div className="sticky bottom-0 z-10 -mx-4 flex flex-col gap-3 border-t bg-background/95 px-4 py-3 backdrop-blur sm:-mx-8 sm:px-8">
        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <span className="type-small text-muted-foreground" aria-live="polite">
            {notice ?? (dirty ? "Unsaved changes" : saved ? "All changes saved" : "Not saved yet")}
          </span>
          <div className="flex flex-wrap gap-2">
            {publication === "PUBLISHED" && (
              <>
                <Button variant="ghost" disabled={busy} onClick={() => setDialog("unpublish")}>
                  Unpublish
                </Button>
                <Button variant="ghost" disabled={busy} onClick={() => setDialog("archive")}>
                  Archive
                </Button>
                <Button disabled={busy || !dirty} onClick={() => run(save, "Saved. Engineers see the change now.")}>
                  Save changes
                </Button>
              </>
            )}
            {publication !== "PUBLISHED" && (
              <>
                {saved && publication === "DRAFT" && (
                  <Button variant="ghost" disabled={busy} onClick={() => setDialog("archive")}>
                    Archive
                  </Button>
                )}
                <Button variant="outline" disabled={busy || (!dirty && Boolean(saved))} onClick={() => run(save, "Draft saved.")}>
                  {saved ? "Save draft" : "Save as draft"}
                </Button>
                <Button disabled={busy} onClick={publish}>
                  {publication === "ARCHIVED" ? "Publish again" : "Publish"}
                </Button>
              </>
            )}
          </div>
        </div>
      </div>

      <ConfirmAction
        open={dialog === "unpublish"}
        onOpenChange={(o) => !o && setDialog(null)}
        title="Move this ticket back to draft?"
        description="Nobody new will be given it. Engineers already working on it can finish."
        confirmLabel="Unpublish"
        onConfirm={() => changePublication("DRAFT")}
      />
      <ConfirmAction
        open={dialog === "archive"}
        onOpenChange={(o) => !o && setDialog(null)}
        title="Archive this ticket?"
        description="It disappears from lists and is never handed out again. Engineers already working on it can finish, and their pull requests and reviews are kept."
        confirmLabel="Archive"
        destructive
        onConfirm={() => changePublication("ARCHIVED")}
      />
    </PageBody>
  );
}

function move<T>(list: T[], from: number, to: number): T[] {
  if (to < 0 || to >= list.length) return list;
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

function PickField({
  id,
  label,
  items,
  value,
  onChange,
  disabled,
  empty,
}: {
  id: string;
  label: string;
  items: { label: string; value: string }[];
  value: string | null;
  onChange: (value: string | null) => void;
  disabled?: boolean;
  empty?: string;
}) {
  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Select items={items} value={value} onValueChange={(v) => onChange(v as string | null)} disabled={disabled}>
        <SelectTrigger id={id} className="w-full">
          <SelectValue placeholder={empty ?? `Choose ${label.toLowerCase()}`} />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            {items.map((item) => (
              <SelectItem key={item.value} value={item.value}>
                {item.label}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
    </Field>
  );
}

function TextField({
  id,
  label,
  hint,
  value,
  onChange,
  rows = 5,
}: {
  id: string;
  label: string;
  hint: string;
  value: string;
  onChange: (value: string) => void;
  rows?: number;
}) {
  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Textarea id={id} rows={rows} value={value} onChange={(e) => onChange(e.target.value)} />
      <FieldDescription>{hint}</FieldDescription>
    </Field>
  );
}

function Row({
  index,
  count,
  label,
  onMove,
  onRemove,
  children,
}: {
  index: number;
  count: number;
  label: string;
  onMove: (to: number) => void;
  onRemove: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-start gap-2">
      <div className="min-w-0 flex-1">{children}</div>
      <div className="flex shrink-0 flex-col gap-1">
        <Button variant="ghost" size="icon-sm" aria-label={`Move ${label} up`} disabled={index === 0} onClick={() => onMove(index - 1)}>
          <ArrowUp />
        </Button>
        <Button variant="ghost" size="icon-sm" aria-label={`Move ${label} down`} disabled={index === count - 1} onClick={() => onMove(index + 1)}>
          <ArrowDown />
        </Button>
        <Button variant="ghost" size="icon-sm" aria-label={`Remove ${label}`} onClick={onRemove}>
          <Trash2 />
        </Button>
      </div>
    </div>
  );
}

function AddButton({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <Button variant="outline" size="sm" className="self-start" onClick={onClick}>
      <Plus data-icon="inline-start" />
      {children}
    </Button>
  );
}

"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, GitBranch, Package, Pencil, Plus, Trash2, Users } from "lucide-react";
import { PageBody, PageHeader } from "@/components/app/PageHeader";
import { AdminForbidden, ConfirmAction } from "@/components/admin/AdminChrome";
import { EditorActionBar } from "@/components/admin/content/EditorActionBar";
import { PickField, TextField } from "@/components/admin/content/EditorFields";
import { PublicationBadge } from "@/components/admin/content/PublicationBadge";
import { CompanyMark, companyFacts } from "@/components/company/CompanyMark";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/Skeleton";
import { ApiError } from "@/lib/api";
import { formatDate } from "@/lib/adminApi";
import {
  companyApi,
  humanEnum,
  type CompanyDetail,
  type CompanyFields,
  type CompanyOptions,
  type ProductFields,
  type Publication,
  type RepositoryFields,
  type SprintFields,
  type TeamFields,
} from "@/lib/contentApi";

const EMPTY: CompanyFields = {
  name: "",
  industry: null,
  description: "",
  mission: "",
  engineeringCulture: "",
  technicalPhilosophy: "",
  tagline: "",
  brandColor: "#1D4ED8",
  headquarters: "",
  foundedYear: null,
  employeeCount: null,
  stage: null,
  customers: "",
  techStack: "",
  values: "",
};

/** WCAG contrast of white text on a #RRGGBB colour (the API enforces 4.5:1; this is the live hint). */
function contrastWithWhite(hex: string): number | null {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) return null;
  const n = parseInt(hex.slice(1), 16);
  const ch = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  const l = 0.2126 * ch((n >> 16) & 255) + 0.7152 * ch((n >> 8) & 255) + 0.0722 * ch(n & 255);
  return 1.05 / (l + 0.05);
}

type StructureDialog =
  | { kind: "team"; id?: string; fields: TeamFields }
  | { kind: "sprint"; id?: string; teamId?: string; fields: SprintFields }
  | { kind: "product"; id?: string; fields: ProductFields }
  | { kind: "repository"; id?: string; productId?: string; fields: RepositoryFields }
  | { kind: "delete"; what: string; name: string; run: () => Promise<CompanyDetail> }
  | null;

/** Create (no companyId) or edit a company, then its teams, sprints, products and repositories. */
export function CompanyEditor({ companyId }: { companyId?: string }) {
  const [options, setOptions] = useState<CompanyOptions | null>(null);
  const [fields, setFields] = useState<CompanyFields>(EMPTY);
  const [saved, setSaved] = useState<CompanyDetail | null>(null);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [dialog, setDialog] = useState<StructureDialog>(null);

  const load = useCallback((c: CompanyDetail, keepFields = false) => {
    setSaved(c);
    if (keepFields) return;
    setFields({
      name: c.name ?? "",
      industry: c.industry,
      description: c.description ?? "",
      mission: c.mission ?? "",
      engineeringCulture: c.engineeringCulture ?? "",
      technicalPhilosophy: c.technicalPhilosophy ?? "",
      tagline: c.tagline ?? "",
      brandColor: c.brandColor ?? "#1D4ED8",
      headquarters: c.headquarters ?? "",
      foundedYear: c.foundedYear,
      employeeCount: c.employeeCount,
      stage: c.stage,
      customers: c.customers ?? "",
      techStack: c.techStack ?? "",
      values: c.values ?? "",
    });
    setDirty(false);
  }, []);

  useEffect(() => {
    let cancelled = false;
    Promise.all([companyApi.options(), companyId ? companyApi.get(companyId) : Promise.resolve(null)])
      .then(([o, c]) => {
        if (cancelled) return;
        setOptions(o);
        if (c) load(c);
      })
      .catch((err) => {
        if (cancelled) return;
        if (err instanceof ApiError && err.status === 403) setForbidden(true);
        else setLoadError(err instanceof Error ? err.message : "Couldn't load the company.");
      });
    return () => {
      cancelled = true;
    };
  }, [companyId, load]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const set = <K extends keyof CompanyFields>(key: K, value: CompanyFields[K]) => {
    setFields((f) => ({ ...f, [key]: value }));
    setDirty(true);
    setNotice(null);
    setError(null);
  };

  const items = useMemo(
    () => ({
      industries: (options?.industries ?? []).map((v) => ({ label: v, value: v })),
      sizes: [{ label: "Not set", value: null }, ...(options?.employeeCounts ?? []).map((v) => ({ label: `${v} people`, value: v }))],
      stages: [{ label: "Not set", value: null }, ...(options?.stages ?? []).map((v) => ({ label: v, value: v }))],
      sprintStatuses: (options?.sprintStatuses ?? []).map((v) => ({ label: humanEnum(v), value: v })),
    }),
    [options]
  );

  const save = async (): Promise<CompanyDetail> => {
    const result = saved ? await companyApi.update(saved.id, fields) : await companyApi.create(fields);
    load(result);
    // Update the address in place: a route change would remount the editor and drop what's on screen.
    if (!saved) window.history.replaceState(null, "", `/admin/content/companies/${result.id}`);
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
    load(await companyApi.setPublication(saved.id, to), dirty);
    setNotice(to === "ARCHIVED" ? "Archived. Nobody new joins it; engineers already there carry on." : "Moved back to draft.");
  };

  /** Structure dialogs save straight away and return the refreshed company. */
  const submitDialog = async () => {
    if (!dialog || !saved) return;
    let result: CompanyDetail;
    switch (dialog.kind) {
      case "team":
        result = dialog.id ? await companyApi.updateTeam(dialog.id, dialog.fields) : await companyApi.addTeam(saved.id, dialog.fields);
        break;
      case "sprint":
        result = dialog.id ? await companyApi.updateSprint(dialog.id, dialog.fields) : await companyApi.addSprint(dialog.teamId!, dialog.fields);
        break;
      case "product":
        result = dialog.id ? await companyApi.updateProduct(dialog.id, dialog.fields) : await companyApi.addProduct(saved.id, dialog.fields);
        break;
      case "repository":
        result = dialog.id
          ? await companyApi.updateRepository(dialog.id, dialog.fields)
          : await companyApi.addRepository(dialog.productId!, dialog.fields);
        break;
      case "delete":
        result = await dialog.run();
        break;
    }
    load(result, true);
    setDialog(null);
  };

  const editDialog = <K extends "team" | "sprint" | "product" | "repository">(patch: Partial<Extract<StructureDialog, { kind: K }>["fields"]>) =>
    setDialog((d) => (d && d.kind !== "delete" ? ({ ...d, fields: { ...d.fields, ...patch } } as StructureDialog) : d));

  const back = (
    <Link href="/admin/content/companies" className="type-small inline-flex w-fit items-center gap-1 text-muted-foreground hover:text-foreground">
      <ArrowLeft className="size-3.5" /> Companies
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
          <AlertTitle>The company couldn&apos;t be loaded</AlertTitle>
          <AlertDescription>{loadError}</AlertDescription>
        </Alert>
      </PageBody>
    );
  }
  if (!options || (companyId && !saved)) {
    return (
      <PageBody className="max-w-3xl">
        {back}
        <Skeleton className="h-10 w-2/3" />
        <Skeleton className="h-96 w-full rounded-xl" />
      </PageBody>
    );
  }

  const publication = saved?.publication ?? "DRAFT";
  const contrast = contrastWithWhite(fields.brandColor);
  const techPreview = fields.techStack.split(",").map((t) => t.trim()).filter(Boolean);
  const facts = companyFacts({
    headquarters: fields.headquarters || null,
    foundedYear: fields.foundedYear,
    employeeCount: fields.employeeCount,
    stage: fields.stage,
  });

  return (
    <PageBody className="max-w-3xl pb-28">
      {back}
      <PageHeader
        title={saved ? saved.name || "Untitled company" : "New company"}
        description={
          saved
            ? `${saved.publishedTickets} live ticket${saved.publishedTickets === 1 ? "" : "s"} · ${saved.engineers} engineer${saved.engineers === 1 ? "" : "s"}`
            : "Saved as a draft first. Add teams, sprints and a repository, then publish."
        }
        actions={<PublicationBadge publication={publication} />}
      />

      {publication === "PUBLISHED" && saved && saved.publishedTickets === 0 && (
        <Alert>
          <AlertTitle>Published, but engineers can&apos;t join yet</AlertTitle>
          <AlertDescription>Onboarding and the catalog only offer companies with at least one published sprint ticket.</AlertDescription>
        </Alert>
      )}

      {/* Live brand preview: how the catalog card will look. */}
      <Card className="border-t-4" style={{ borderTopColor: contrast ? fields.brandColor : undefined }}>
        <CardHeader>
          <CardDescription>How engineers see it</CardDescription>
          <div className="flex items-start gap-3 pt-1">
            <CompanyMark name={fields.name || "?"} color={contrast ? fields.brandColor : null} size="lg" />
            <div className="flex min-w-0 flex-col gap-1">
              <CardTitle className="text-lg">{fields.name || "Company name"}</CardTitle>
              <span className="type-small text-muted-foreground">{fields.tagline || "Tagline"}</span>
              <div className="flex flex-wrap gap-1.5 pt-1">{fields.industry && <Badge variant="secondary">{fields.industry}</Badge>}</div>
            </div>
          </div>
        </CardHeader>
        {(fields.description || facts || techPreview.length > 0) && (
          <CardContent className="flex flex-col gap-2">
            {fields.description && <p className="type-small text-muted-foreground">{fields.description}</p>}
            {facts && <p className="type-small text-muted-foreground">{facts}</p>}
            {techPreview.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {techPreview.slice(0, 5).map((t) => (
                  <Badge key={t} variant="outline" className="font-mono text-[11px]">
                    {t}
                  </Badge>
                ))}
              </div>
            )}
          </CardContent>
        )}
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Identity</CardTitle>
          <CardDescription>Companies are fictional: an invented name, a brand colour and a one-line promise.</CardDescription>
        </CardHeader>
        <CardContent>
          <FieldGroup className="grid gap-4 sm:grid-cols-2">
            <Field>
              <FieldLabel htmlFor="name">Name</FieldLabel>
              <Input id="name" maxLength={255} placeholder="Northlight Grid" value={fields.name} onChange={(e) => set("name", e.target.value)} />
            </Field>
            <PickField id="industry" label="Industry" items={items.industries} value={fields.industry} onChange={(v) => set("industry", v)} />
            <Field className="sm:col-span-2">
              <FieldLabel htmlFor="tagline">Tagline</FieldLabel>
              <Input id="tagline" maxLength={160} placeholder="Meters that never miss a reading." value={fields.tagline} onChange={(e) => set("tagline", e.target.value)} />
            </Field>
            <Field className="sm:col-span-2">
              <FieldLabel htmlFor="brand">Brand colour</FieldLabel>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  aria-label="Pick brand colour"
                  className="h-9 w-12 cursor-pointer rounded-lg border bg-transparent p-1"
                  value={/^#[0-9a-f]{6}$/i.test(fields.brandColor) ? fields.brandColor : "#000000"}
                  onChange={(e) => set("brandColor", e.target.value.toUpperCase())}
                />
                <Input id="brand" className="w-32 font-mono" maxLength={7} value={fields.brandColor} onChange={(e) => set("brandColor", e.target.value)} />
                <span className={contrast !== null && contrast < 4.5 ? "type-small text-destructive" : "type-small text-muted-foreground"}>
                  {contrast === null ? "Use a hex code like #1D4ED8." : `White text contrast ${contrast.toFixed(1)}:1${contrast < 4.5 ? " — too light, needs 4.5:1" : ""}`}
                </span>
              </div>
            </Field>
            <TextField id="description" label="Description" rows={2} hint="One or two sentences: what the company does." value={fields.description} onChange={(v) => set("description", v)} />
            <TextField id="customers" label="Who it serves" rows={2} hint="One sentence about its customers." value={fields.customers} onChange={(v) => set("customers", v)} />
          </FieldGroup>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Profile</CardTitle>
          <CardDescription>The facts engineers see on the company page.</CardDescription>
        </CardHeader>
        <CardContent>
          <FieldGroup className="grid gap-4 sm:grid-cols-2">
            <Field>
              <FieldLabel htmlFor="hq">Headquarters</FieldLabel>
              <Input id="hq" maxLength={120} placeholder="Kigali, Rwanda" value={fields.headquarters} onChange={(e) => set("headquarters", e.target.value)} />
            </Field>
            <Field>
              <FieldLabel htmlFor="founded">Founded</FieldLabel>
              <Input
                id="founded"
                type="number"
                min={1900}
                placeholder="2021"
                value={fields.foundedYear ?? ""}
                onChange={(e) => set("foundedYear", e.target.value === "" ? null : Number(e.target.value))}
              />
            </Field>
            <PickField id="size" label="Size" items={items.sizes} value={fields.employeeCount} onChange={(v) => set("employeeCount", v)} />
            <PickField id="stage" label="Stage" items={items.stages} value={fields.stage} onChange={(v) => set("stage", v)} />
            <Field className="sm:col-span-2">
              <FieldLabel htmlFor="stack">Tech stack</FieldLabel>
              <Input id="stack" placeholder="Go, Rust, PostgreSQL, Kafka" value={fields.techStack} onChange={(e) => set("techStack", e.target.value)} />
              <FieldDescription>Separate with commas. The first five show on the catalog card.</FieldDescription>
            </Field>
            <Field className="sm:col-span-2">
              <FieldLabel htmlFor="values">How we work</FieldLabel>
              <textarea
                id="values"
                rows={3}
                className="flex min-h-16 w-full rounded-lg border border-input bg-transparent px-3 py-2 text-base shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 md:text-sm"
                placeholder={"Readings are sacred\nShip small\nOwn the pager"}
                value={fields.values}
                onChange={(e) => set("values", e.target.value)}
              />
              <FieldDescription>One value per line.</FieldDescription>
            </Field>
          </FieldGroup>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Engineering culture</CardTitle>
          <CardDescription>Shapes how engineers are expected to work; the AI mentor reads it too.</CardDescription>
        </CardHeader>
        <CardContent>
          <FieldGroup>
            <TextField id="mission" label="Mission" rows={2} hint="One sentence." value={fields.mission} onChange={(v) => set("mission", v)} />
            <TextField id="culture" label="Engineering culture" rows={3} hint="How the team works day to day." value={fields.engineeringCulture} onChange={(v) => set("engineeringCulture", v)} />
            <TextField id="philosophy" label="Technical philosophy" rows={3} hint="The trade-offs it makes on purpose." value={fields.technicalPhilosophy} onChange={(v) => set("technicalPhilosophy", v)} />
          </FieldGroup>
        </CardContent>
      </Card>

      {saved ? (
        <>
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Users className="size-4 text-muted-foreground" /> Teams and sprints
              </CardTitle>
              <CardDescription>Tickets belong to a sprint; a sprint belongs to a team. Changes here save straight away.</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              {saved.teams.length === 0 && <p className="type-small text-muted-foreground">No teams yet.</p>}
              {saved.teams.map((t) => (
                <div key={t.id} className="flex flex-col gap-3 rounded-lg border p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 flex-col">
                      <span className="font-medium">{t.name}</span>
                      {t.description && <span className="type-small text-muted-foreground">{t.description}</span>}
                    </div>
                    <div className="flex shrink-0 gap-1">
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Edit ${t.name}`}
                        onClick={() =>
                          setDialog({
                            kind: "team",
                            id: t.id,
                            fields: {
                              name: t.name,
                              description: t.description ?? "",
                              responsibilities: t.responsibilities ?? "",
                              currentInitiative: t.currentInitiative ?? "",
                            },
                          })
                        }
                      >
                        <Pencil />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Delete ${t.name}`}
                        onClick={() => setDialog({ kind: "delete", what: "team", name: t.name, run: () => companyApi.deleteTeam(t.id) })}
                      >
                        <Trash2 />
                      </Button>
                    </div>
                  </div>
                  <ul className="flex flex-col divide-y rounded-md border bg-muted/30">
                    {t.sprints.map((s) => (
                      <li key={s.id} className="flex items-center justify-between gap-3 px-3 py-2">
                        <div className="flex min-w-0 flex-col">
                          <span className="type-small font-medium">{s.title}</span>
                          <span className="type-small text-muted-foreground">
                            {[humanEnum(s.status), s.startDate && s.endDate ? `${formatDate(s.startDate)} – ${formatDate(s.endDate)}` : null, `${s.tickets} ticket${s.tickets === 1 ? "" : "s"}`]
                              .filter(Boolean)
                              .join(" · ")}
                          </span>
                        </div>
                        <div className="flex shrink-0 gap-1">
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            aria-label={`Edit ${s.title}`}
                            onClick={() =>
                              setDialog({
                                kind: "sprint",
                                id: s.id,
                                fields: { title: s.title, goal: s.goal ?? "", status: s.status, startDate: s.startDate, endDate: s.endDate },
                              })
                            }
                          >
                            <Pencil />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            aria-label={`Delete ${s.title}`}
                            onClick={() => setDialog({ kind: "delete", what: "sprint", name: s.title, run: () => companyApi.deleteSprint(s.id) })}
                          >
                            <Trash2 />
                          </Button>
                        </div>
                      </li>
                    ))}
                    {t.sprints.length === 0 && <li className="type-small px-3 py-2 text-muted-foreground">No sprints yet.</li>}
                  </ul>
                  <Button
                    variant="outline"
                    size="sm"
                    className="self-start"
                    onClick={() =>
                      setDialog({ kind: "sprint", teamId: t.id, fields: { title: "", goal: "", status: "ACTIVE", startDate: null, endDate: null } })
                    }
                  >
                    <Plus data-icon="inline-start" /> Add sprint
                  </Button>
                </div>
              ))}
              <Button
                variant="outline"
                size="sm"
                className="self-start"
                onClick={() => setDialog({ kind: "team", fields: { name: "", description: "", responsibilities: "", currentInitiative: "" } })}
              >
                <Plus data-icon="inline-start" /> Add team
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Package className="size-4 text-muted-foreground" /> Products and repositories
              </CardTitle>
              <CardDescription>
                Tickets are worked in a repository. Onboarding matches engineers by the repository language, so start it with one of{" "}
                {options.languages.join(", ")}.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              {saved.products.length === 0 && <p className="type-small text-muted-foreground">No products yet.</p>}
              {saved.products.map((p) => (
                <div key={p.id} className="flex flex-col gap-3 rounded-lg border p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 flex-col">
                      <span className="font-medium">{p.name}</span>
                      {p.description && <span className="type-small text-muted-foreground">{p.description}</span>}
                    </div>
                    <div className="flex shrink-0 gap-1">
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Edit ${p.name}`}
                        onClick={() =>
                          setDialog({
                            kind: "product",
                            id: p.id,
                            fields: {
                              name: p.name,
                              description: p.description ?? "",
                              businessPurpose: p.businessPurpose ?? "",
                              targetUsers: p.targetUsers ?? "",
                              technicalContext: p.technicalContext ?? "",
                              architectureOverview: p.architectureOverview ?? "",
                            },
                          })
                        }
                      >
                        <Pencil />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Delete ${p.name}`}
                        onClick={() => setDialog({ kind: "delete", what: "product", name: p.name, run: () => companyApi.deleteProduct(p.id) })}
                      >
                        <Trash2 />
                      </Button>
                    </div>
                  </div>
                  <ul className="flex flex-col divide-y rounded-md border bg-muted/30">
                    {p.repositories.map((r) => (
                      <li key={r.id} className="flex items-center justify-between gap-3 px-3 py-2">
                        <div className="flex min-w-0 items-center gap-2">
                          <GitBranch className="size-3.5 shrink-0 text-muted-foreground" />
                          <span className="type-small truncate font-mono">{r.name}</span>
                          <span className="type-small truncate text-muted-foreground">
                            {[r.language, r.framework, `${r.tickets} ticket${r.tickets === 1 ? "" : "s"}`].filter(Boolean).join(" · ")}
                          </span>
                        </div>
                        <div className="flex shrink-0 gap-1">
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            aria-label={`Edit ${r.name}`}
                            onClick={() =>
                              setDialog({ kind: "repository", id: r.id, fields: { name: r.name, language: r.language ?? "", framework: r.framework ?? "" } })
                            }
                          >
                            <Pencil />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            aria-label={`Delete ${r.name}`}
                            onClick={() => setDialog({ kind: "delete", what: "repository", name: r.name, run: () => companyApi.deleteRepository(r.id) })}
                          >
                            <Trash2 />
                          </Button>
                        </div>
                      </li>
                    ))}
                    {p.repositories.length === 0 && <li className="type-small px-3 py-2 text-muted-foreground">No repositories yet.</li>}
                  </ul>
                  <Button
                    variant="outline"
                    size="sm"
                    className="self-start"
                    onClick={() => setDialog({ kind: "repository", productId: p.id, fields: { name: "", language: "", framework: "" } })}
                  >
                    <Plus data-icon="inline-start" /> Add repository
                  </Button>
                </div>
              ))}
              <Button
                variant="outline"
                size="sm"
                className="self-start"
                onClick={() =>
                  setDialog({
                    kind: "product",
                    fields: { name: "", description: "", businessPurpose: "", targetUsers: "", technicalContext: "", architectureOverview: "" },
                  })
                }
              >
                <Plus data-icon="inline-start" /> Add product
              </Button>
            </CardContent>
          </Card>
        </>
      ) : (
        <p className="type-small text-muted-foreground">Save the company to add its teams, sprints, products and repositories.</p>
      )}

      <EditorActionBar
        publication={publication}
        isSaved={Boolean(saved)}
        dirty={dirty}
        busy={busy}
        notice={notice}
        error={error}
        noun="company"
        unpublishDescription="Engineers can't join it any more. Engineers already working there carry on."
        archiveDescription="It disappears from onboarding and the catalog. Engineers already working there keep their tickets and history."
        onSave={() => run(save, publication === "PUBLISHED" ? "Saved. Engineers see the change now." : "Draft saved.")}
        onPublish={() =>
          run(async () => {
            const c = dirty || !saved ? await save() : saved;
            load(await companyApi.setPublication(c.id, "PUBLISHED"));
          }, "Published.")
        }
        onChangePublication={changePublication}
      />

      {/* Structure dialogs (add, edit, delete) */}
      <ConfirmAction
        open={dialog !== null}
        onOpenChange={(o) => !o && setDialog(null)}
        title={
          !dialog
            ? ""
            : dialog.kind === "delete"
              ? `Delete ${dialog.name}?`
              : `${"id" in dialog && dialog.id ? "Edit" : "Add"} ${dialog.kind}`
        }
        description={
          !dialog
            ? ""
            : dialog.kind === "delete"
              ? `Only empty ${dialog.what}s can be deleted; you'll be told if something still uses it.`
              : dialog.kind === "sprint"
                ? "Tickets are assigned to sprints."
                : dialog.kind === "repository"
                  ? "Where the engineer works on the ticket."
                  : "Engineers see this on the company pages."
        }
        confirmLabel={dialog?.kind === "delete" ? "Delete" : "Save"}
        destructive={dialog?.kind === "delete"}
        onConfirm={submitDialog}
      >
        {dialog?.kind === "team" && (
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="team-name">Name</FieldLabel>
              <Input id="team-name" value={dialog.fields.name} onChange={(e) => editDialog<"team">({ name: e.target.value })} />
            </Field>
            <TextField id="team-desc" label="Description" rows={2} hint="What the team owns." value={dialog.fields.description} onChange={(v) => editDialog<"team">({ description: v })} />
            <TextField id="team-resp" label="Responsibilities" rows={2} hint="Services and duties." value={dialog.fields.responsibilities} onChange={(v) => editDialog<"team">({ responsibilities: v })} />
            <TextField id="team-init" label="Current initiative" rows={2} hint="What they're pushing on now." value={dialog.fields.currentInitiative} onChange={(v) => editDialog<"team">({ currentInitiative: v })} />
          </FieldGroup>
        )}
        {dialog?.kind === "sprint" && (
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="sprint-title">Title</FieldLabel>
              <Input id="sprint-title" placeholder="Meter Ingest Sprint 4" value={dialog.fields.title} onChange={(e) => editDialog<"sprint">({ title: e.target.value })} />
            </Field>
            <TextField id="sprint-goal" label="Goal" rows={2} hint="What the sprint must achieve." value={dialog.fields.goal} onChange={(v) => editDialog<"sprint">({ goal: v })} />
            <div className="grid gap-4 sm:grid-cols-3">
              <PickField id="sprint-status" label="Status" items={items.sprintStatuses} value={dialog.fields.status} onChange={(v) => editDialog<"sprint">({ status: v ?? "ACTIVE" })} />
              <Field>
                <FieldLabel htmlFor="sprint-start">Starts</FieldLabel>
                <Input id="sprint-start" type="date" value={dialog.fields.startDate ?? ""} onChange={(e) => editDialog<"sprint">({ startDate: e.target.value || null })} />
              </Field>
              <Field>
                <FieldLabel htmlFor="sprint-end">Ends</FieldLabel>
                <Input id="sprint-end" type="date" value={dialog.fields.endDate ?? ""} onChange={(e) => editDialog<"sprint">({ endDate: e.target.value || null })} />
              </Field>
            </div>
          </FieldGroup>
        )}
        {dialog?.kind === "product" && (
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="product-name">Name</FieldLabel>
              <Input id="product-name" value={dialog.fields.name} onChange={(e) => editDialog<"product">({ name: e.target.value })} />
            </Field>
            <TextField id="product-desc" label="Description" rows={2} hint="One sentence." value={dialog.fields.description} onChange={(v) => editDialog<"product">({ description: v })} />
            <TextField id="product-purpose" label="Business purpose" rows={2} hint="Why it exists." value={dialog.fields.businessPurpose} onChange={(v) => editDialog<"product">({ businessPurpose: v })} />
            <TextField id="product-users" label="Target users" rows={2} hint="Who uses it." value={dialog.fields.targetUsers} onChange={(v) => editDialog<"product">({ targetUsers: v })} />
            <TextField id="product-tech" label="Technical context" rows={2} hint="How it's built." value={dialog.fields.technicalContext} onChange={(v) => editDialog<"product">({ technicalContext: v })} />
            <TextField id="product-arch" label="Architecture overview" rows={2} hint="The main moving parts." value={dialog.fields.architectureOverview} onChange={(v) => editDialog<"product">({ architectureOverview: v })} />
          </FieldGroup>
        )}
        {dialog?.kind === "repository" && (
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="repo-name">Name</FieldLabel>
              <Input id="repo-name" className="font-mono" placeholder="meter-ingest-service" value={dialog.fields.name} onChange={(e) => editDialog<"repository">({ name: e.target.value })} />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="repo-lang">Language</FieldLabel>
                <Input id="repo-lang" placeholder="Go 1.23" value={dialog.fields.language} onChange={(e) => editDialog<"repository">({ language: e.target.value })} />
              </Field>
              <Field>
                <FieldLabel htmlFor="repo-fw">Framework</FieldLabel>
                <Input id="repo-fw" placeholder="chi" value={dialog.fields.framework} onChange={(e) => editDialog<"repository">({ framework: e.target.value })} />
              </Field>
            </div>
          </FieldGroup>
        )}
      </ConfirmAction>
    </PageBody>
  );
}

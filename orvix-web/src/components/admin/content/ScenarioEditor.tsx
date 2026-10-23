"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { PageBody, PageHeader } from "@/components/app/PageHeader";
import { AdminForbidden } from "@/components/admin/AdminChrome";
import { EditorActionBar } from "@/components/admin/content/EditorActionBar";
import { PublicationBadge } from "@/components/admin/content/PublicationBadge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Card, CardContent } from "@/components/ui/card";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/Skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { ApiError } from "@/lib/api";
import { scenarioApi, type Publication, type ScenarioDetail } from "@/lib/contentApi";

/** Create (no scenarioId) or edit a scenario: a title and the brief engineers answer. */
export function ScenarioEditor({ scenarioId }: { scenarioId?: string }) {
  const [title, setTitle] = useState("");
  const [prompt, setPrompt] = useState("");
  const [view, setView] = useState<"write" | "preview">("write");
  const [saved, setSaved] = useState<ScenarioDetail | null>(null);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const load = useCallback((s: ScenarioDetail) => {
    setSaved(s);
    setTitle(s.title ?? "");
    setPrompt(s.prompt ?? "");
    setDirty(false);
  }, []);

  useEffect(() => {
    if (!scenarioId) return;
    let cancelled = false;
    scenarioApi
      .get(scenarioId)
      .then((s) => !cancelled && load(s))
      .catch((err) => {
        if (cancelled) return;
        if (err instanceof ApiError && err.status === 403) setForbidden(true);
        else setLoadError(err instanceof Error ? err.message : "Couldn't load the scenario.");
      });
    return () => {
      cancelled = true;
    };
  }, [scenarioId, load]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const edit = (setter: (v: string) => void) => (v: string) => {
    setter(v);
    setDirty(true);
    setNotice(null);
    setError(null);
  };

  const save = async (): Promise<ScenarioDetail> => {
    const result = saved ? await scenarioApi.update(saved.id, { title, prompt }) : await scenarioApi.create({ title, prompt });
    load(result);
    // Update the address in place: a route change would remount the editor and drop what's on screen.
    if (!saved) window.history.replaceState(null, "", `/admin/content/scenarios/${result.id}`);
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
    load(await scenarioApi.setPublication(saved.id, to));
    setNotice(to === "ARCHIVED" ? "Archived. Engineers who answered it still see their work." : "Moved back to draft.");
  };

  const back = (
    <Link href="/admin/content/scenarios" className="type-small inline-flex w-fit items-center gap-1 text-muted-foreground hover:text-foreground">
      <ArrowLeft className="size-3.5" /> Scenarios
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
          <AlertTitle>The scenario couldn&apos;t be loaded</AlertTitle>
          <AlertDescription>{loadError}</AlertDescription>
        </Alert>
      </PageBody>
    );
  }
  if (scenarioId && !saved) {
    return (
      <PageBody className="max-w-3xl">
        {back}
        <Skeleton className="h-10 w-2/3" />
        <Skeleton className="h-80 w-full rounded-xl" />
      </PageBody>
    );
  }

  const publication = saved?.publication ?? "DRAFT";
  const answered = saved?.submissions ?? 0;

  return (
    <PageBody className="max-w-3xl pb-28">
      {back}
      <PageHeader
        title={saved ? saved.title || "Untitled scenario" : "New scenario"}
        description={
          saved
            ? answered === 0
              ? "No engineer has answered it yet."
              : `${answered} engineer${answered === 1 ? " has" : "s have"} answered it.`
            : "Saved as a draft first. Only admins see drafts."
        }
        actions={<PublicationBadge publication={publication} />}
      />

      {publication === "PUBLISHED" && answered > 0 && (
        <Alert>
          <AlertTitle>Engineers have answered this scenario</AlertTitle>
          <AlertDescription>
            Their answers were written against the current brief. Fix mistakes freely, but write a new scenario rather than changing
            the question.
          </AlertDescription>
        </Alert>
      )}

      <Card>
        <CardContent>
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="title">Title</FieldLabel>
              <Input id="title" maxLength={255} placeholder="Database CPU maxed out" value={title} onChange={(e) => edit(setTitle)(e.target.value)} />
            </Field>
            <Field>
              <div className="flex items-center justify-between gap-3">
                <FieldLabel htmlFor="prompt">Brief</FieldLabel>
                <Tabs value={view} onValueChange={(v) => setView(v as "write" | "preview")}>
                  <TabsList>
                    <TabsTrigger value="write">Write</TabsTrigger>
                    <TabsTrigger value="preview">Preview</TabsTrigger>
                  </TabsList>
                </Tabs>
              </div>
              {view === "write" ? (
                <Textarea
                  id="prompt"
                  rows={16}
                  value={prompt}
                  placeholder={"Describe the situation the engineer walks into, what they know, and what you want them to decide or explain."}
                  onChange={(e) => edit(setPrompt)(e.target.value)}
                />
              ) : (
                // Same styles as the engineer's scenario page.
                <div className="flex min-h-80 flex-col gap-4 rounded-lg border bg-background p-6">
                  <span className="type-small text-muted-foreground">Brief</span>
                  <h2 className="type-h1">{title || "Untitled scenario"}</h2>
                  <p className="type-lead whitespace-pre-wrap text-muted-foreground">{prompt || "The brief is empty."}</p>
                </div>
              )}
              <FieldDescription>Shown as written, line breaks included. Engineers answer in their own words and a reviewer gives feedback.</FieldDescription>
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
        noun="scenario"
        unpublishDescription="Engineers stop seeing it. Anyone who already answered keeps their answer and review."
        archiveDescription="It disappears for engineers who haven't answered it and stops taking answers. Those who answered keep their work and reviews."
        onSave={() => run(save, publication === "PUBLISHED" ? "Saved. Engineers see the change now." : "Draft saved.")}
        onPublish={() =>
          run(async () => {
            const s = dirty || !saved ? await save() : saved;
            load(await scenarioApi.setPublication(s.id, "PUBLISHED"));
          }, "Published. Engineers can answer it now.")
        }
        onChangePublication={changePublication}
      />
    </PageBody>
  );
}

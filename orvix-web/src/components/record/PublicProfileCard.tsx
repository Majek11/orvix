"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, Copy, ExternalLink, Globe } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/Skeleton";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { fetchWithAuth } from "@/lib/api";

interface Settings {
  handle: string;
  enabled: boolean;
  headline: string | null;
  bio: string | null;
  showGithub: boolean;
  githubConnected: boolean;
}

/** Turns the engineer's public, verified record on or off, and shares it. Off by default. */
export function PublicProfileCard() {
  const [saved, setSaved] = useState<Settings | null>(null);
  const [form, setForm] = useState<Settings | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetchWithAuth<Settings>("/engineer/public-profile")
      .then((s) => {
        if (cancelled) return;
        setSaved(s);
        setForm(s);
      })
      .catch((err) => !cancelled && setError(err instanceof Error ? err.message : "Couldn't load your public profile settings."));
    return () => {
      cancelled = true;
    };
  }, []);

  if (!form || !saved) {
    return error ? (
      <Alert variant="destructive">
        <AlertDescription>{error}</AlertDescription>
      </Alert>
    ) : (
      <Skeleton className="h-40 w-full rounded-xl" />
    );
  }

  const url = typeof window === "undefined" ? `/e/${saved.handle}` : `${window.location.origin}/e/${saved.handle}`;
  const dirty = JSON.stringify(form) !== JSON.stringify(saved);
  const set = (patch: Partial<Settings>) => {
    setForm({ ...form, ...patch });
    setNotice(null);
    setError(null);
  };

  const save = async (next: Settings) => {
    setBusy(true);
    setError(null);
    try {
      const s = await fetchWithAuth<Settings>("/engineer/public-profile", {
        method: "PUT",
        body: JSON.stringify({ handle: next.handle, enabled: next.enabled, headline: next.headline, bio: next.bio, showGithub: next.showGithub }),
      });
      setSaved(s);
      setForm(s);
      setNotice(s.enabled ? "Your record is public." : "Your record is private.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't save.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex flex-wrap items-center gap-2">
          <Globe className="size-4 text-muted-foreground" />
          Public record
          <Badge variant={saved.enabled ? "success" : "secondary"}>{saved.enabled ? "Public" : "Private"}</Badge>
        </CardTitle>
        <CardDescription>
          A page you can share that lists only work Orvix verified: shipped tickets with their pull requests, resolved incidents and
          accepted decisions. Your email never appears.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {saved.enabled && (
          <div className="flex flex-col gap-2 rounded-lg border bg-muted/30 p-3">
            <div className="flex items-center gap-2">
              <code className="type-code min-w-0 flex-1 truncate rounded bg-background px-2 py-1">{url}</code>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Copy link"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(url);
                    setCopied(true);
                    setTimeout(() => setCopied(false), 1500);
                  } catch {
                    // Clipboard unavailable; the link is visible to copy by hand.
                  }
                }}
              >
                {copied ? <CheckCircle2 className="text-success" /> : <Copy />}
              </Button>
            </div>
            <div className="flex flex-wrap gap-2">
              <a href={`/e/${saved.handle}`} target="_blank" rel="noreferrer" className={buttonVariants({ variant: "outline", size: "sm" })}>
                View public page <ExternalLink data-icon="inline-end" />
              </a>
              <a
                href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`}
                target="_blank"
                rel="noreferrer"
                className={buttonVariants({ variant: "outline", size: "sm" })}
              >
                Share on LinkedIn
              </a>
              <a
                href={`https://x.com/intent/post?url=${encodeURIComponent(url)}&text=${encodeURIComponent("My verified engineering record on Orvix")}`}
                target="_blank"
                rel="noreferrer"
                className={buttonVariants({ variant: "outline", size: "sm" })}
              >
                Share on X
              </a>
            </div>
          </div>
        )}

        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="public-handle">Your link</FieldLabel>
            <div className="flex items-center rounded-lg border focus-within:ring-[3px] focus-within:ring-ring/50">
              <span className="type-small whitespace-nowrap border-r bg-muted px-3 py-2 text-muted-foreground">useorvix.site/e/</span>
              <input
                id="public-handle"
                className="h-9 min-w-0 flex-1 bg-transparent px-3 text-sm outline-none"
                maxLength={30}
                value={form.handle}
                onChange={(e) => set({ handle: e.target.value.toLowerCase() })}
              />
            </div>
            <FieldDescription>3–30 lowercase letters, numbers or dashes.</FieldDescription>
          </Field>
          <Field>
            <FieldLabel htmlFor="public-headline">Headline</FieldLabel>
            <Input
              id="public-headline"
              maxLength={120}
              placeholder="Backend engineer focused on payments and reliability"
              value={form.headline ?? ""}
              onChange={(e) => set({ headline: e.target.value })}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="public-bio">About you (optional)</FieldLabel>
            <Textarea id="public-bio" rows={3} maxLength={600} value={form.bio ?? ""} onChange={(e) => set({ bio: e.target.value })} />
          </Field>
          <label className="type-small flex items-center gap-2">
            <input
              type="checkbox"
              className="size-4 accent-primary"
              checked={form.showGithub}
              disabled={!form.githubConnected}
              onChange={(e) => set({ showGithub: e.target.checked })}
            />
            Link my GitHub profile {!form.githubConnected && <span className="text-muted-foreground">(connect GitHub first)</span>}
          </label>
        </FieldGroup>

        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        <div className="flex flex-wrap items-center gap-2">
          {saved.enabled ? (
            <>
              <Button onClick={() => save(form)} disabled={busy || !dirty}>
                {busy && <Spinner data-icon="inline-start" />}
                Save changes
              </Button>
              <Button variant="ghost" onClick={() => save({ ...form, enabled: false })} disabled={busy}>
                Make private
              </Button>
            </>
          ) : (
            <Button onClick={() => save({ ...form, enabled: true })} disabled={busy}>
              {busy && <Spinner data-icon="inline-start" />}
              Make my record public
            </Button>
          )}
          {notice && (
            <span className="type-small text-muted-foreground" aria-live="polite">
              {notice}
            </span>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

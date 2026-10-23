"use client";

import { useState } from "react";
import { ConfirmAction } from "@/components/admin/AdminChrome";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import type { Publication } from "@/lib/contentApi";

/**
 * The bottom bar shared by every content editor: save, publish, unpublish and archive, with
 * confirmation for the last two. Sticky, so it stays in reach while editing long content.
 */
export function EditorActionBar({
  publication,
  isSaved,
  dirty,
  busy,
  notice,
  error,
  noun,
  unpublishDescription,
  archiveDescription,
  onSave,
  onPublish,
  onChangePublication,
}: {
  publication: Publication;
  isSaved: boolean;
  dirty: boolean;
  busy: boolean;
  notice: string | null;
  error: string | null;
  /** "ticket", "scenario"… used in the dialog titles. */
  noun: string;
  unpublishDescription: string;
  archiveDescription: string;
  onSave: () => void;
  onPublish: () => void;
  onChangePublication: (to: Publication) => Promise<void>;
}) {
  const [dialog, setDialog] = useState<"unpublish" | "archive" | null>(null);

  return (
    <>
      <div className="sticky bottom-0 z-10 -mx-4 flex flex-col gap-3 border-t bg-background/95 px-4 py-3 backdrop-blur sm:-mx-8 sm:px-8">
        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <span className="type-small text-muted-foreground" aria-live="polite">
            {notice ?? (dirty ? "Unsaved changes" : isSaved ? "All changes saved" : "Not saved yet")}
          </span>
          <div className="flex flex-wrap gap-2">
            {publication === "PUBLISHED" ? (
              <>
                <Button variant="ghost" disabled={busy} onClick={() => setDialog("unpublish")}>
                  Unpublish
                </Button>
                <Button variant="ghost" disabled={busy} onClick={() => setDialog("archive")}>
                  Archive
                </Button>
                <Button disabled={busy || !dirty} onClick={onSave}>
                  Save changes
                </Button>
              </>
            ) : (
              <>
                {isSaved && publication === "DRAFT" && (
                  <Button variant="ghost" disabled={busy} onClick={() => setDialog("archive")}>
                    Archive
                  </Button>
                )}
                <Button variant="outline" disabled={busy || (!dirty && isSaved)} onClick={onSave}>
                  {isSaved ? "Save draft" : "Save as draft"}
                </Button>
                <Button disabled={busy} onClick={onPublish}>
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
        title={`Move this ${noun} back to draft?`}
        description={unpublishDescription}
        confirmLabel="Unpublish"
        onConfirm={() => onChangePublication("DRAFT")}
      />
      <ConfirmAction
        open={dialog === "archive"}
        onOpenChange={(o) => !o && setDialog(null)}
        title={`Archive this ${noun}?`}
        description={archiveDescription}
        confirmLabel="Archive"
        destructive
        onConfirm={() => onChangePublication("ARCHIVED")}
      />
    </>
  );
}

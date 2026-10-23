"use client";

import { Fragment, useMemo, useState } from "react";
import { ChevronDown, ChevronRight, MessageSquarePlus, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import type { DiffFile, PeerFileComment } from "@/lib/peerReviewApi";
import { cn } from "@/lib/utils";

type Row =
  | { kind: "hunk"; text: string }
  | { kind: "add" | "del" | "ctx"; text: string; oldNo: number | null; newNo: number | null };

/** Unified-diff patch (GitHub's per-file "patch") to rows with old/new line numbers. */
export function parsePatch(patch: string): Row[] {
  const rows: Row[] = [];
  let oldNo = 0;
  let newNo = 0;
  for (const line of patch.split("\n")) {
    const hunk = /^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@/.exec(line);
    if (hunk) {
      oldNo = Number(hunk[1]);
      newNo = Number(hunk[2]);
      rows.push({ kind: "hunk", text: line });
    } else if (line.startsWith("+")) {
      rows.push({ kind: "add", text: line.slice(1), oldNo: null, newNo: newNo++ });
    } else if (line.startsWith("-")) {
      rows.push({ kind: "del", text: line.slice(1), oldNo: oldNo++, newNo: null });
    } else if (line.startsWith("\\")) {
      continue; // "\ No newline at end of file"
    } else if (line.length > 0 || rows.length > 0) {
      rows.push({ kind: "ctx", text: line.slice(1), oldNo: oldNo++, newNo: newNo++ });
    }
  }
  // A trailing newline in the patch leaves one empty context row; drop it.
  const last = rows[rows.length - 1];
  if (last && last.kind === "ctx" && last.text === "") rows.pop();
  return rows;
}

/** Comments stay in view while long code lines scroll sideways (a phone-width diff). */
const PINNED = "sticky left-3 w-[min(44rem,calc(100vw-5rem))]";

const STATUS: Record<string, string> = { added: "Added", removed: "Removed", modified: "Modified", renamed: "Renamed" };

function FileDiff({
  file,
  comments,
  onAdd,
  onRemove,
}: {
  file: DiffFile;
  comments: (PeerFileComment & { index: number })[];
  onAdd?: (line: number, text: string) => void;
  onRemove?: (index: number) => void;
}) {
  const [open, setOpen] = useState(true);
  const [draftLine, setDraftLine] = useState<number | null>(null);
  const [draft, setDraft] = useState("");
  const rows = useMemo(() => (file.patch ? parsePatch(file.patch) : []), [file.patch]);

  const save = () => {
    if (draftLine != null && draft.trim() && onAdd) onAdd(draftLine, draft.trim());
    setDraftLine(null);
    setDraft("");
  };

  return (
    <div className="overflow-hidden rounded-xl border bg-card">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center gap-2 border-b bg-surface px-3 py-2 text-left"
        aria-expanded={open}
      >
        {open ? <ChevronDown className="size-4 shrink-0" /> : <ChevronRight className="size-4 shrink-0" />}
        <span className="type-code min-w-0 flex-1 truncate">{file.filename}</span>
        <Badge variant="secondary">{STATUS[file.status] ?? file.status}</Badge>
        <span className="type-code shrink-0 text-success-foreground">+{file.additions}</span>
        <span className="type-code shrink-0 text-destructive">-{file.deletions}</span>
      </button>
      {open &&
        (file.patch == null ? (
          <p className="type-small p-4 text-muted-foreground">No text diff for this file (binary or too large). Open it on GitHub.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse font-mono text-xs leading-5">
              <tbody>
                {rows.map((row, i) => {
                  if (row.kind === "hunk") {
                    return (
                      <tr key={i} className="bg-muted/60 text-muted-foreground">
                        <td colSpan={3} className="px-3 py-1">
                          {row.text}
                        </td>
                      </tr>
                    );
                  }
                  const line = row.newNo;
                  const here = line == null ? [] : comments.filter((c) => c.line === line);
                  const commentable = !!onAdd && line != null;
                  return (
                    <Fragment key={i}>
                      <tr
                        className={cn(
                          "group",
                          row.kind === "add" && "bg-success-soft",
                          row.kind === "del" && "bg-destructive/10",
                        )}
                      >
                        <td className="w-10 select-none px-2 text-right text-muted-foreground">{row.oldNo ?? ""}</td>
                        <td className="w-10 select-none px-2 text-right text-muted-foreground">
                          {commentable ? (
                            <button
                              type="button"
                              onClick={() => {
                                setDraftLine(line);
                                setDraft("");
                              }}
                              className="relative w-full text-right hover:text-foreground"
                              aria-label={`Comment on line ${line}`}
                            >
                              <MessageSquarePlus className="absolute -left-1 top-0.5 size-3.5 opacity-0 group-hover:opacity-100 focus-visible:opacity-100" />
                              {line}
                            </button>
                          ) : (
                            (line ?? "")
                          )}
                        </td>
                        <td className="whitespace-pre px-3">
                          <span className="select-none text-muted-foreground">{row.kind === "add" ? "+" : row.kind === "del" ? "-" : " "}</span>
                          {row.text}
                        </td>
                      </tr>
                      {here.map((c) => (
                        <tr key={`c${c.index}`}>
                          <td colSpan={3} className="px-3 py-2">
                            <div className={cn("flex items-start gap-2 rounded-lg border bg-background p-2.5 font-sans", PINNED)}>
                              <p className="type-small flex-1 whitespace-pre-wrap">{c.comment}</p>
                              {onRemove && (
                                <Button type="button" size="icon-sm" variant="ghost" onClick={() => onRemove(c.index)} aria-label="Remove comment">
                                  <X />
                                </Button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                      {draftLine != null && draftLine === line && (
                        <tr>
                          <td colSpan={3} className="px-3 py-2">
                            <div className={cn("flex flex-col gap-2 font-sans", PINNED)}>
                              <Textarea
                                autoFocus
                                rows={3}
                                maxLength={1000}
                                value={draft}
                                onChange={(e) => setDraft(e.target.value)}
                                aria-label={`Comment on ${file.filename} line ${line}`}
                                placeholder="Ask a question or suggest a change on this line."
                              />
                              <div className="flex justify-end gap-2">
                                <Button type="button" size="sm" variant="ghost" onClick={() => setDraftLine(null)}>
                                  Cancel
                                </Button>
                                <Button type="button" size="sm" onClick={save} disabled={!draft.trim()}>
                                  Add comment
                                </Button>
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
            {file.truncated && <p className="type-small border-t p-3 text-muted-foreground">This file&apos;s diff is cut short. See the rest on GitHub.</p>}
          </div>
        ))}
    </div>
  );
}

/** The pull request's changed files; with {@code onAdd}, clicking a line number adds a comment on that line. */
export function DiffView({
  files,
  comments,
  onAdd,
  onRemove,
}: {
  files: DiffFile[];
  comments: PeerFileComment[];
  onAdd?: (path: string, line: number, text: string) => void;
  onRemove?: (index: number) => void;
}) {
  return (
    <div className="flex flex-col gap-3">
      {files.map((f) => (
        <FileDiff
          key={f.filename}
          file={f}
          comments={comments.map((c, index) => ({ ...c, index })).filter((c) => c.path === f.filename)}
          onAdd={onAdd ? (line, text) => onAdd(f.filename, line, text) : undefined}
          onRemove={onRemove}
        />
      ))}
    </div>
  );
}

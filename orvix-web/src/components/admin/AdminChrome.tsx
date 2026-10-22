"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronLeft, ChevronRight, ShieldCheck } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { APP_NAV, isNavItemActive } from "@/components/navigation/app-nav";
import { cn } from "@/lib/utils";

const ADMIN_LINKS = APP_NAV.find((s) => s.id === "admin")?.items ?? [];

/** Links between the admin console pages. */
export function AdminNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Admin console" className="-mt-4 flex gap-1 overflow-x-auto">
      {ADMIN_LINKS.map((item) => {
        const active = isNavItemActive(item, pathname);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "type-small shrink-0 rounded-lg px-3 py-1.5 transition-colors hover:bg-muted hover:text-foreground",
              active ? "bg-muted font-medium text-foreground" : "text-muted-foreground"
            )}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

/** Shown when the API refuses: the page never decides access itself. */
export function AdminForbidden() {
  return (
    <Empty className="border">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <ShieldCheck />
        </EmptyMedia>
        <EmptyTitle>Administrators only</EmptyTitle>
        <EmptyDescription>Your account can&apos;t use the admin console.</EmptyDescription>
      </EmptyHeader>
    </Empty>
  );
}

export function Pager({
  page,
  totalPages,
  totalItems,
  noun,
  onPage,
}: {
  page: number;
  totalPages: number;
  totalItems: number;
  noun: [string, string];
  onPage: (page: number) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="type-small text-muted-foreground">
        {totalItems.toLocaleString()} {totalItems === 1 ? noun[0] : noun[1]}
        {totalPages > 1 && ` · page ${page + 1} of ${totalPages}`}
      </span>
      {totalPages > 1 && (
        <div className="flex gap-2">
          <Button variant="outline" size="sm" disabled={page === 0} onClick={() => onPage(page - 1)}>
            <ChevronLeft data-icon="inline-start" />
            Previous
          </Button>
          <Button variant="outline" size="sm" disabled={page + 1 >= totalPages} onClick={() => onPage(page + 1)}>
            Next
            <ChevronRight data-icon="inline-end" />
          </Button>
        </div>
      )}
    </div>
  );
}

/** A KPI tile: a label, one number, and an optional line of context. */
export function StatTile({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="flex flex-col gap-1 rounded-xl border bg-card p-4">
      <span className="type-small text-muted-foreground">{label}</span>
      <span className="text-2xl font-semibold tracking-tight text-foreground tabular-nums">{value}</span>
      {note && <span className="type-small text-muted-foreground">{note}</span>}
    </div>
  );
}

/**
 * Confirms an admin action. With {@code reasonLabel} it also asks for a reason, which is required
 * and goes into the audit log.
 */
export function ConfirmAction({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  destructive = false,
  reasonLabel,
  onConfirm,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  confirmLabel: string;
  destructive?: boolean;
  reasonLabel?: string;
  onConfirm: (reason: string) => Promise<void>;
  /** Extra fields, shown above the reason. */
  children?: React.ReactNode;
}) {
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const needsReason = Boolean(reasonLabel);

  const close = (next: boolean) => {
    if (busy) return;
    if (!next) {
      setReason("");
      setError(null);
    }
    onOpenChange(next);
  };

  const confirm = async () => {
    setBusy(true);
    setError(null);
    try {
      await onConfirm(reason.trim());
      setReason("");
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "The action failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        {children}
        {needsReason && (
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="admin-reason">{reasonLabel}</FieldLabel>
              <Textarea id="admin-reason" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} rows={3} />
              <FieldDescription>Recorded in the audit log.</FieldDescription>
            </Field>
          </FieldGroup>
        )}
        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => close(false)} disabled={busy}>
            Cancel
          </Button>
          <Button variant={destructive ? "destructive" : "default"} onClick={confirm} disabled={busy || (needsReason && !reason.trim())}>
            {busy && <Spinner data-icon="inline-start" />}
            {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

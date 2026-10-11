import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * The one page-header pattern for app screens: title, an optional line that says what the page
 * is for, and optional actions on the right. Pair with <PageBody> for consistent width/padding.
 */
export function PageHeader({ title, description, actions, className }: { title: string; description?: ReactNode; actions?: ReactNode; className?: string }) {
  return (
    <div className={cn("flex flex-col gap-4 border-b pb-6 sm:flex-row sm:items-end sm:justify-between", className)}>
      <div className="flex min-w-0 flex-col gap-1.5">
        <h1 className="type-h2 text-foreground">{title}</h1>
        {description && <p className="type-body max-w-[64ch] text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

/** Standard content column for app pages. */
export function PageBody({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 py-8 sm:px-6 lg:px-8", className)}>{children}</div>;
}

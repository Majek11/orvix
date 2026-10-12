import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { AuthShell, type PanelKind } from "./AuthShell";

const TONES = {
  neutral: "bg-accent text-accent-foreground",
  success: "bg-success-soft text-success-foreground",
  danger: "bg-destructive/10 text-destructive",
} as const;

/**
 * A single-purpose account page (forgot/reset password, verify email, OAuth callback) laid out
 * exactly like log in: same shell, same type scale, same brand panel.
 */
export function AuthStatusCard({
  icon: Icon,
  tone = "neutral",
  title,
  description,
  children,
  spin = false,
  panel = "review",
}: {
  icon: LucideIcon;
  tone?: keyof typeof TONES;
  title: string;
  description?: ReactNode;
  children?: ReactNode;
  spin?: boolean;
  panel?: PanelKind;
}) {
  return (
    <AuthShell panel={panel}>
      <span className={cn("grid size-11 place-items-center rounded-xl", TONES[tone])}>
        <Icon className={cn("size-5", spin && "animate-spin motion-reduce:animate-none")} />
      </span>
      <div className="flex flex-col gap-2">
        <h1 className="type-h2">{title}</h1>
        {description && <div className="type-body text-muted-foreground">{description}</div>}
      </div>
      {children && <div className="flex flex-col gap-4">{children}</div>}
    </AuthShell>
  );
}

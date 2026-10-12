import type { ReactNode } from "react";
import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

const TONES = {
  neutral: "bg-accent text-accent-foreground",
  success: "bg-success-soft text-success-foreground",
  danger: "bg-destructive/10 text-destructive",
} as const;

/** Shell for single-purpose auth screens (verify email, reset password, OAuth callback). */
export function AuthStatusCard({
  icon: Icon,
  tone = "neutral",
  title,
  description,
  children,
  spin = false,
}: {
  icon: LucideIcon;
  tone?: keyof typeof TONES;
  title: string;
  description?: ReactNode;
  children?: ReactNode;
  spin?: boolean;
}) {
  return (
    <div className="flex min-h-screen flex-col bg-background px-4 py-8 text-foreground sm:px-8">
      <Link href="/" className="text-lg font-semibold tracking-tight">
        <span className="text-primary">{"//"}</span> Orvix
      </Link>
      <main id="main" className="mx-auto flex w-full max-w-md flex-1 items-center py-12">
        <div className="flex w-full flex-col gap-6 rounded-2xl border bg-card p-8 shadow-sm">
          <span className={cn("grid size-12 place-items-center rounded-xl", TONES[tone])}>
            <Icon className={cn("size-6", spin && "animate-spin motion-reduce:animate-none")} />
          </span>
          <div className="flex flex-col gap-2">
            <h1 className="type-h2">{title}</h1>
            {description && <div className="type-body text-muted-foreground">{description}</div>}
          </div>
          {children && <div className="flex flex-col gap-3">{children}</div>}
        </div>
      </main>
    </div>
  );
}

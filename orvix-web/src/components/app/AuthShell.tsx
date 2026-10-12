import type { ReactNode } from "react";
import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { Clock, KeyRound, LogOut, Mail, Map, ShieldCheck, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";

/**
 * The one layout for every account page: sign up, log in, forgot/reset password, email
 * verification and OAuth callbacks. Form or message on the left, the graphite brand panel on
 * the right (hidden below lg). Small pages get the same treatment as login: they are onboarding.
 */
export function AuthShell({ children, panel = "review" }: { children: ReactNode; panel?: PanelKind }) {
  return (
    <div className="grid min-h-screen bg-background text-foreground lg:grid-cols-[1fr_minmax(0,560px)]">
      <main id="main" className="flex flex-col px-4 py-8 sm:px-8">
        <Link href="/" className="w-fit text-lg font-semibold tracking-tight">
          <span className="text-primary">{"//"}</span> Orvix
        </Link>
        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-6 py-12">{children}</div>
      </main>
      <BrandPanel panel={panel} />
    </div>
  );
}

export type PanelKind = "review" | "password" | "verify";

function BrandPanel({ panel }: { panel: PanelKind }) {
  return (
    <aside className="dark relative hidden overflow-hidden bg-background text-foreground lg:flex lg:flex-col lg:justify-between lg:p-12">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[360px] bg-[radial-gradient(70%_100%_at_30%_0%,rgba(38,109,240,0.16),transparent_70%)]"
      />
      <div className="relative flex flex-col gap-4">
        <h2 className="type-h1 max-w-[16ch]">Engineering is more than writing code</h2>
        <p className="type-lead max-w-[42ch] text-muted-foreground">
          Practise the decisions backend engineers make: work through realistic challenges, submit your solution and get
          reviewed on how you think.
        </p>
      </div>
      <div className="relative">{panel === "password" ? <PasswordFacts /> : panel === "verify" ? <NextSteps /> : <ReviewPreview />}</div>
      <p className="type-small relative text-muted-foreground">© 2026 Orvix</p>
    </aside>
  );
}

function PanelCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-3 rounded-xl border bg-card p-4 shadow-lg">
      <span className="type-small text-muted-foreground">{title}</span>
      {children}
    </div>
  );
}

function ReviewPreview() {
  return (
    <div aria-hidden="true">
      <PanelCard title="Review · Cascading failure postmortem">
        {[
          { label: "Root cause", verdict: "Satisfied" },
          { label: "Timeline", verdict: "Satisfied" },
          { label: "Action items", verdict: "Needs work" },
        ].map((row) => (
          <div key={row.label} className="flex items-center justify-between rounded-lg border bg-popover px-3 py-2">
            <span className="type-small">{row.label}</span>
            <Badge variant={row.verdict === "Satisfied" ? "success" : "alert"}>{row.verdict}</Badge>
          </div>
        ))}
      </PanelCard>
    </div>
  );
}

function FactRow({ icon: Icon, text }: { icon: LucideIcon; text: string }) {
  return (
    <li className="flex items-start gap-3 rounded-lg border bg-popover px-3 py-2.5">
      <Icon className="mt-0.5 size-4 shrink-0 text-link" />
      <span className="type-small">{text}</span>
    </li>
  );
}

/** True properties of the reset flow (PasswordResetService). Keep in sync if it changes. */
function PasswordFacts() {
  return (
    <PanelCard title="How password reset works">
      <ul className="flex flex-col gap-2">
        <FactRow icon={Clock} text="Reset links expire after one hour." />
        <FactRow icon={KeyRound} text="Each link works once, then it's used up." />
        <FactRow icon={LogOut} text="Choosing a new password signs out your other sessions." />
        <FactRow icon={ShieldCheck} text="We never tell anyone whether an email has an account." />
      </ul>
    </PanelCard>
  );
}

function NextSteps() {
  return (
    <PanelCard title="What happens next">
      <ol className="flex flex-col gap-2">
        {[
          { icon: Mail, text: "Confirm your email address" },
          { icon: Map, text: "Tell us what you want to work on" },
          { icon: Sparkles, text: "Start your first engineering challenge" },
        ].map(({ icon: Icon, text }, i) => (
          <li key={text} className="flex items-center gap-3 rounded-lg border bg-popover px-3 py-2.5">
            <span className="grid size-6 shrink-0 place-items-center rounded-full bg-accent text-[12px] font-medium text-accent-foreground">
              {i + 1}
            </span>
            <Icon className="size-4 shrink-0 text-muted-foreground" />
            <span className="type-small">{text}</span>
          </li>
        ))}
      </ol>
    </PanelCard>
  );
}

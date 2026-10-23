import type { ReactNode } from "react";
import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { Check, Clock, KeyRound, LogOut, Mail, Map, ShieldCheck, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import { AuthPanelStory } from "./AuthPanelStory";

/**
 * The one layout for every account page: sign up, log in, forgot/reset password, email
 * verification, OAuth callbacks and onboarding. Form or message on the left, the graphite brand
 * panel on the right (hidden below lg). Small pages get the same treatment as login.
 *
 * `wide` gives question screens room for rows of choices; `headerAction` sits opposite the wordmark.
 */
export function AuthShell({
  children,
  panel = "review",
  wide = false,
  headerAction,
}: {
  children: ReactNode;
  panel?: PanelKind;
  wide?: boolean;
  headerAction?: ReactNode;
}) {
  return (
    <div className="grid min-h-screen bg-background text-foreground lg:grid-cols-[1fr_minmax(0,560px)]">
      <main id="main" className="flex flex-col px-4 py-8 sm:px-8">
        <div className="flex items-center justify-between gap-4">
          <Link href="/" className="w-fit text-lg font-semibold tracking-tight">
            <span className="text-primary">{"//"}</span> Orvix
          </Link>
          {headerAction}
        </div>
        <div className={cn("mx-auto flex w-full flex-1 flex-col justify-center gap-6 py-12", wide ? "max-w-xl" : "max-w-sm")}>
          {children}
        </div>
      </main>
      <BrandPanel panel={panel} />
    </div>
  );
}

/**
 * review / github: animated product story (desktop only).
 * password: how reset works. verify: next steps with step 1 current. verified / onboarding: step 2
 * current. onboarded: step 3 current.
 */
export type PanelKind = "review" | "github" | "password" | "verify" | "verified" | "onboarding" | "onboarded";

const STEPS_DONE: Record<"verify" | "verified" | "onboarding" | "onboarded", number> = { verify: 0, verified: 1, onboarding: 1, onboarded: 2 };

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
      <div className="relative min-h-[260px]">
        {panel === "review" || panel === "github" ? (
          <AuthPanelStory kind={panel} />
        ) : panel === "password" ? (
          <PasswordFacts />
        ) : (
          <NextSteps done={STEPS_DONE[panel]} />
        )}
      </div>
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

/** CSS-only staggered entrance (no JS); reduced motion shows rows immediately. */
const ENTER = "animate-in fade-in-0 slide-in-from-bottom-1 fill-mode-both duration-500 ease-snappy motion-reduce:animate-none";
const delay = (i: number) => ({ animationDelay: `${450 + i * 140}ms` });

function FactRow({ icon: Icon, text, index }: { icon: LucideIcon; text: string; index: number }) {
  return (
    <li className={cn("flex items-start gap-3 rounded-lg border bg-popover px-3 py-2.5", ENTER)} style={delay(index)}>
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
        <FactRow index={0} icon={Clock} text="Reset links expire after one hour." />
        <FactRow index={1} icon={KeyRound} text="Each link works once, then it's used up." />
        <FactRow index={2} icon={LogOut} text="Choosing a new password signs out your other sessions." />
        <FactRow index={3} icon={ShieldCheck} text="We never tell anyone whether an email has an account." />
      </ul>
    </PanelCard>
  );
}

/** Onboarding steps; `done` = how many are complete. The current step is highlighted. */
function NextSteps({ done }: { done: number }) {
  const steps = [
    { icon: Mail, text: "Confirm your email address" },
    { icon: Map, text: "Tell us what you want to work on" },
    { icon: Sparkles, text: "Start your first engineering challenge" },
  ];
  return (
    <PanelCard title="What happens next">
      <ol className="flex flex-col gap-2">
        {steps.map(({ icon: Icon, text }, i) => {
          const isDone = i < done;
          const isCurrent = i === done;
          return (
            <li
              key={text}
              aria-current={isCurrent ? "step" : undefined}
              className={cn(
                "flex items-center gap-3 rounded-lg border bg-popover px-3 py-2.5",
                isCurrent && "border-primary/60",
                ENTER
              )}
              style={delay(i)}
            >
              <span
                className={cn(
                  "grid size-6 shrink-0 place-items-center rounded-full text-[12px] font-medium",
                  isDone ? "bg-success text-[#121418]" : isCurrent ? "bg-primary text-primary-foreground" : "bg-accent text-accent-foreground"
                )}
              >
                {isDone ? <Check className="size-3.5" strokeWidth={3} /> : i + 1}
              </span>
              <Icon className="size-4 shrink-0 text-muted-foreground" />
              <span className="type-small flex-1">{text}</span>
              {isCurrent && (
                <span className={cn("rounded-full bg-accent px-2 py-0.5 text-[11px] font-medium text-accent-foreground", ENTER)} style={delay(steps.length)}>
                  You are here
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </PanelCard>
  );
}

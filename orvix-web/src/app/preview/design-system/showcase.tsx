"use client";

import type { ReactNode } from "react";
import { useTheme } from "next-themes";
import { ArrowUpRight, GitPullRequest, Moon, Siren, Sun } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Label } from "@/components/ui/label";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Kbd } from "@/components/ui/kbd";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/Skeleton";
import { Spinner } from "@/components/ui/spinner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { ColorPair } from "./_showcase/color-pair";
import { StateMatrix, previewState } from "./_showcase/state-matrix";

const ROLE_PAIRS = [
  { name: "Page", background: "background", foreground: "foreground" },
  { name: "Card", background: "card", foreground: "card-foreground" },
  { name: "Popover", background: "popover", foreground: "popover-foreground" },
  { name: "Primary action", background: "primary", foreground: "primary-foreground" },
  { name: "Secondary action", background: "secondary", foreground: "secondary-foreground" },
  { name: "Muted text", background: "background", foreground: "muted-foreground" },
  { name: "Accent wash", background: "accent", foreground: "accent-foreground" },
  { name: "Link text", background: "background", foreground: "link" },
  { name: "Destructive", background: "background", foreground: "destructive" },
  { name: "Alert status", background: "alert-soft", foreground: "alert-foreground" },
  { name: "Success status", background: "success-soft", foreground: "success-foreground" },
];

const SWATCHES = ["primary", "primary-active", "link", "alert", "success", "destructive", "border", "input", "ring", "chart-1", "chart-2", "chart-3", "chart-4", "chart-5"];

const TYPE_TOKENS = [
  { token: "type-display", spec: "40–68 / 1.04 / 600 / -0.035em", use: "Marketing hero", sample: "Learn to think like a senior engineer" },
  { token: "type-h1", spec: "30–40 / 1.12 / 600 / -0.028em", use: "Page titles", sample: "Your engineering journey" },
  { token: "type-h2", spec: "24 / 1.25 / 600 / -0.02em", use: "Section heads", sample: "What a week at PayFlow looks like" },
  { token: "type-h3", spec: "17 / 1.4 / 600 / -0.01em", use: "Card titles", sample: "Cascading failure postmortem" },
  { token: "type-lead", spec: "18 / 1.6 / 400", use: "Intro paragraphs", sample: "Every scenario happens inside a working company." },
  { token: "type-body", spec: "15 / 1.6 / 400", use: "Running text", sample: "Write a blameless postmortem that names the root cause." },
  { token: "type-label", spec: "13 / 1.4 / 500", use: "Field labels, tabs", sample: "Email address" },
  { token: "type-small", spec: "13 / 1.5 / 400", use: "Meta, help text", sample: "Reviewed 2 hours ago" },
  { token: "type-code", spec: "12.5 / 1.6 / mono", use: "Code and logs only", sample: "retry(() => charge(req, { idempotencyKey }))" },
];

const RADII = [
  { token: "rounded-sm", value: "4px", use: "Kbd, small accents" },
  { token: "rounded-md", value: "6px", use: "Menu items, small buttons" },
  { token: "rounded-lg", value: "8px", use: "Buttons, inputs, tabs" },
  { token: "rounded-xl", value: "12px", use: "Cards, dialogs" },
  { token: "rounded-2xl", value: "16px", use: "Toasts, large containers" },
  { token: "rounded-3xl", value: "20px", use: "Feature and bento cards" },
  { token: "rounded-4xl", value: "pill", use: "Badges" },
];

const ELEVATION = [
  { token: "shadow-xs", use: "Buttons, inputs" },
  { token: "shadow-sm", use: "Cards at rest" },
  { token: "shadow-md", use: "Menus, popovers" },
  { token: "shadow-lg", use: "Dialogs, floating panels" },
];

const MOTION = [
  { token: "ease-snappy", curve: "cubic-bezier(0.23, 1, 0.32, 1)", ms: "150–200ms", use: "Anything entering; button press; hover" },
  { token: "ease-glide", curve: "cubic-bezier(0.77, 0, 0.175, 1)", ms: "250–300ms", use: "Things moving on screen" },
  { token: "ease-drawer", curve: "cubic-bezier(0.32, 0.72, 0, 1)", ms: "300–500ms", use: "Sheets and drawers" },
];

const BUTTON_VARIANTS = ["default", "secondary", "outline", "ghost", "destructive", "link"] as const;

function Section({ id, title, description, children, dark = false }: { id: string; title: string; description?: string; children: ReactNode; dark?: boolean }) {
  return (
    <section id={id} className={dark ? "dark bg-background text-foreground" : ""}>
      <div className="mx-auto flex max-w-6xl flex-col gap-8 px-4 py-16 sm:px-8">
        <div className="flex max-w-2xl flex-col gap-2">
          <h2 className="type-h2">{title}</h2>
          {description && <p className="type-body text-muted-foreground">{description}</p>}
        </div>
        {children}
      </div>
    </section>
  );
}

function Example({ title, tone, caption, children }: { title: string; tone?: "do" | "dont"; caption: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-3 rounded-xl border bg-card p-5">
      <span className={tone === "dont" ? "type-label text-destructive" : "type-label text-success-foreground"}>{title}</span>
      <div className="flex flex-wrap items-center gap-3">{children}</div>
      <p className="type-small text-muted-foreground">{caption}</p>
    </div>
  );
}

function ExampleScreen() {
  return (
    <Card className="w-full max-w-xl">
      <CardHeader>
        <CardTitle>Cascading failure postmortem</CardTitle>
        <CardDescription>Notification service · Observability</CardDescription>
        <CardAction>
          <Badge variant="alert">Needs work</Badge>
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <p className="type-body">
          A dependency failure took down order processing for 47 minutes. Name the root cause, the contributing factors and
          action items concrete enough to prevent a repeat.
        </p>
        <Alert>
          <Siren />
          <AlertTitle>Reviewer note</AlertTitle>
          <AlertDescription>Your timeline is solid. The action items need owners and deadlines.</AlertDescription>
        </Alert>
      </CardContent>
      <CardFooter className="flex justify-between gap-3">
        <div className="flex items-center gap-2">
          <Avatar className="size-7">
            <AvatarFallback>RK</AvatarFallback>
          </Avatar>
          <span className="type-small text-muted-foreground">Reviewed 2 hours ago</span>
        </div>
        <div className="flex gap-2">
          <Button variant="outline">View review</Button>
          <Button>Revise submission</Button>
        </div>
      </CardFooter>
    </Card>
  );
}

export function DesignSystemShowcase() {
  const { resolvedTheme, setTheme } = useTheme();

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-10 border-b bg-background/85 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-8">
          <div className="flex items-center gap-3">
            <span className="type-h3">Orvix design system</span>
            <Badge variant="secondary">Preview</Badge>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
          >
            {/* Icons switch in CSS so server and client render identical markup. */}
            <Moon data-icon="inline-start" className="dark:hidden" />
            <Sun data-icon="inline-start" className="hidden dark:block" />
            Toggle theme
          </Button>
        </div>
      </header>

      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 pb-6 pt-16 sm:px-8">
        <h1 className="type-display max-w-[16ch]">One system for every Orvix surface</h1>
        <p className="type-lead max-w-[60ch] text-muted-foreground">
          Light is the default. Graphite is the dark theme and the band colour on marketing pages. Orvix blue marks progress and
          the one primary action on a screen.
        </p>
      </div>

      <Section id="color" title="Colour roles" description="Each role as a surface with its text colour and measured contrast. Body text needs 4.5:1.">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {ROLE_PAIRS.map((pair) => (
            <ColorPair key={pair.name} {...pair} />
          ))}
        </div>
      </Section>

      <Section id="color-dark" dark title="Colour roles in graphite" description="The same roles inside a class=&quot;dark&quot; band.">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {ROLE_PAIRS.map((pair) => (
            <ColorPair key={pair.name} {...pair} />
          ))}
        </div>
      </Section>

      <Section id="palette" title="Palette" description="Status colours are semantic: amber means something is broken, green means it is resolved.">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
          {SWATCHES.map((token) => (
            <div key={token} className="flex flex-col gap-2">
              <div className="h-14 rounded-lg border" style={{ background: `var(--${token})` }} />
              <span className="type-code text-muted-foreground">--{token}</span>
            </div>
          ))}
        </div>
      </Section>

      <Section id="type" title="Typography" description="Geist for everything, Geist Mono only for code and log output. Sentence case, no all-caps labels.">
        <div className="flex flex-col divide-y rounded-xl border bg-card">
          {TYPE_TOKENS.map((t) => (
            <div key={t.token} className="grid grid-cols-1 gap-2 p-4 md:grid-cols-[160px_220px_1fr] md:items-baseline md:gap-6">
              <div className="flex flex-col">
                <span className="type-code">{t.token}</span>
                <span className="type-small text-muted-foreground">{t.use}</span>
              </div>
              <span className="type-code text-muted-foreground">{t.spec}</span>
              <span className={`${t.token} truncate`}>{t.sample}</span>
            </div>
          ))}
        </div>
        <p className="type-body max-w-[68ch]">
          Running text sits at 15px with generous leading so long scenario briefs stay readable. Links use the{" "}
          <a href="#color" className="text-link underline-offset-4 hover:underline">
            link colour
          </a>
          , which is a deeper blue than the button fill, and inline code looks like <code className="type-code rounded-sm bg-muted px-1 py-0.5">idempotencyKey</code>.
        </p>
      </Section>

      <Section id="shape" title="Radius, elevation and motion">
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-7">
          {RADII.map((r) => (
            <div key={r.token} className="flex flex-col gap-2">
              <div className={`h-16 border-2 border-primary/50 bg-accent ${r.token}`} />
              <span className="type-code">{r.token} · {r.value}</span>
              <span className="type-small text-muted-foreground">{r.use}</span>
            </div>
          ))}
        </div>
        <Separator />
        <div className="grid grid-cols-2 gap-6 lg:grid-cols-4">
          {ELEVATION.map((e) => (
            <div key={e.token} className={`flex h-24 flex-col justify-end rounded-xl border bg-card p-4 ${e.token}`}>
              <span className="type-code">{e.token}</span>
              <span className="type-small text-muted-foreground">{e.use}</span>
            </div>
          ))}
        </div>
        <Separator />
        <div className="flex flex-col divide-y rounded-xl border bg-card">
          {MOTION.map((m) => (
            <div key={m.token} className="grid grid-cols-1 gap-1 p-4 md:grid-cols-[140px_280px_110px_1fr] md:gap-6">
              <span className="type-code">{m.token}</span>
              <span className="type-code text-muted-foreground">{m.curve}</span>
              <span className="type-small">{m.ms}</span>
              <span className="type-small text-muted-foreground">{m.use}</span>
            </div>
          ))}
        </div>
      </Section>

      <Section id="actions" title="Buttons" description="One family. Press scales to 0.97; hover changes the fill, never the opacity.">
        <div className="rounded-xl border bg-card p-4">
          <StateMatrix
            rows={BUTTON_VARIANTS}
            render={(variant, state) => (
              <Button variant={variant} {...previewState(state)}>
                Submit review
              </Button>
            )}
          />
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button size="xs">Extra small</Button>
          <Button size="sm">Small</Button>
          <Button>Default</Button>
          <Button size="lg">Large</Button>
          <Button size="xl">Begin your journey</Button>
          <Button variant="outline">
            <GitPullRequest data-icon="inline-start" />
            Open pull request
          </Button>
          <Button variant="secondary">
            View brief
            <ArrowUpRight data-icon="inline-end" />
          </Button>
          <Button disabled>
            <Spinner data-icon="inline-start" />
            Submitting
          </Button>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Badge>Default</Badge>
          <Badge variant="secondary">Postmortem</Badge>
          <Badge variant="outline">Observability</Badge>
          <Badge variant="success">Satisfied</Badge>
          <Badge variant="alert">Needs work</Badge>
          <Badge variant="destructive">Rejected</Badge>
          <span className="type-small flex items-center gap-1.5 text-muted-foreground">
            Search <Kbd>⌘</Kbd>
            <Kbd>K</Kbd>
          </span>
        </div>
      </Section>

      <Section id="inputs" title="Inputs" description="Controls share the 36px height with buttons.">
        <FieldGroup className="max-w-md">
          <Field>
            <FieldLabel htmlFor="ds-email">Email address</FieldLabel>
            <Input id="ds-email" type="email" placeholder="you@company.com" />
            <FieldDescription>We send your verification link here.</FieldDescription>
          </Field>
          <Field data-invalid>
            <FieldLabel htmlFor="ds-password">Password</FieldLabel>
            <Input id="ds-password" type="password" aria-invalid defaultValue="short" />
            <FieldError>Use at least 8 characters, with an uppercase letter and a number.</FieldError>
          </Field>
          <Field data-disabled>
            <FieldLabel htmlFor="ds-company">Company</FieldLabel>
            <Input id="ds-company" disabled defaultValue="PayFlow" />
          </Field>
          <Field>
            <FieldLabel htmlFor="ds-reflection">Reflection</FieldLabel>
            <Textarea id="ds-reflection" placeholder="What would you do differently next time?" />
          </Field>
        </FieldGroup>
      </Section>

      <Section id="feedback" title="Feedback and empty states">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Alert>
            <Siren />
            <AlertTitle>Incident in progress</AlertTitle>
            <AlertDescription>payments-api p95 latency is above 2 seconds. You are on call.</AlertDescription>
          </Alert>
          <Alert variant="destructive">
            <AlertTitle>Submission failed</AlertTitle>
            <AlertDescription>The reflection is empty. Write at least one paragraph, then submit again.</AlertDescription>
          </Alert>
        </div>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Empty className="border">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <GitPullRequest />
              </EmptyMedia>
              <EmptyTitle>No reviews yet</EmptyTitle>
              <EmptyDescription>Complete a scenario and your first review will appear here.</EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Button>Start a scenario</Button>
            </EmptyContent>
          </Empty>
          <div className="flex flex-col gap-3 rounded-xl border bg-card p-6">
            <span className="type-label">Loading</span>
            <Skeleton className="h-5 w-2/3" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-5/6" />
            <span className="type-small flex items-center gap-2 text-muted-foreground">
              <Spinner /> Fetching your journey
            </span>
          </div>
        </div>
      </Section>

      <Section id="navigation" title="Tabs">
        <Tabs defaultValue="next" className="max-w-xl">
          <TabsList>
            <TabsTrigger value="next">Next experience</TabsTrigger>
            <TabsTrigger value="progress">Recent progress</TabsTrigger>
            <TabsTrigger value="history">History</TabsTrigger>
          </TabsList>
          <TabsContent value="next" className="type-body pt-3 text-muted-foreground">Your next scenario is picked from your weakest competency.</TabsContent>
          <TabsContent value="progress" className="type-body pt-3 text-muted-foreground">Evidence you have earned in the last 30 days.</TabsContent>
          <TabsContent value="history" className="type-body pt-3 text-muted-foreground">Every scenario you have completed.</TabsContent>
        </Tabs>
      </Section>

      <Section id="overlays" title="Overlays" description="Dialogs confirm, sheets hold context beside the work, menus hold secondary actions.">
        <div className="flex flex-wrap items-center gap-3">
          <Dialog>
            <DialogTrigger render={<Button variant="outline" />}>Book a session</DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Book a mentor session</DialogTitle>
                <DialogDescription>Your mentor sees your latest submission and review before the call.</DialogDescription>
              </DialogHeader>
              <div className="flex flex-col gap-2">
                <Label htmlFor="ds-topic">What do you want to work on?</Label>
                <Input id="ds-topic" placeholder="Designing retries for payment providers" />
              </div>
              <DialogFooter>
                <DialogClose render={<Button variant="outline" />}>Cancel</DialogClose>
                <Button>Request session</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
          <Sheet>
            <SheetTrigger render={<Button variant="outline" />}>Engineering context</SheetTrigger>
            <SheetContent>
              <SheetHeader>
                <SheetTitle>payments-api</SheetTitle>
                <SheetDescription>Owned by the Payments team. Last deploy v2.14, rolled back at 14:22.</SheetDescription>
              </SheetHeader>
            </SheetContent>
          </Sheet>
          <DropdownMenu>
            <DropdownMenuTrigger render={<Button variant="ghost" />}>Ada Obi</DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuGroup>
                <DropdownMenuLabel>Signed in as Ada</DropdownMenuLabel>
                <DropdownMenuItem>Profile</DropdownMenuItem>
                <DropdownMenuItem>Settings</DropdownMenuItem>
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
              <DropdownMenuGroup>
                <DropdownMenuItem>Log out</DropdownMenuItem>
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>
          <Tooltip>
            <TooltipTrigger render={<Button variant="outline" size="icon" aria-label="Open pull request" />}>
              <GitPullRequest />
            </TooltipTrigger>
            <TooltipContent>Open pull request</TooltipContent>
          </Tooltip>
          <Button variant="secondary" onClick={() => toast("Submission saved", { description: "Cascading failure postmortem" })}>
            Show toast
          </Button>
        </div>
      </Section>

      <Section id="rules" title="Do and don't">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Example title="Do" tone="do" caption="One primary action per group.">
            <Button>Revise submission</Button>
            <Button variant="outline">View review</Button>
          </Example>
          <Example title="Don't" tone="dont" caption="Two primaries compete for the same click.">
            <Button>Revise submission</Button>
            <Button>View review</Button>
          </Example>
          <Example title="Do" tone="do" caption="Sentence-case labels that say what the thing is.">
            <span className="type-label">Current focus</span>
          </Example>
          <Example title="Don't" tone="dont" caption="Tracked all-caps eyebrows read as template chrome.">
            <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">Current focus</span>
          </Example>
          <Example title="Do" tone="do" caption="Status colours carry meaning: amber is broken, green is resolved.">
            <Badge variant="alert">Firing</Badge>
            <Badge variant="success">Resolved</Badge>
          </Example>
          <Example title="Don't" tone="dont" caption="Blue fill as body text fails contrast on light backgrounds; use the link colour.">
            <span className="type-body" style={{ color: "#266df0" }}>Read the full review</span>
          </Example>
        </div>
      </Section>

      <Section id="screen" title="Example screen" description="A review card built only from tokens and components.">
        <ExampleScreen />
      </Section>
      <Section id="screen-dark" dark title="Example screen in graphite">
        <ExampleScreen />
      </Section>
    </div>
  );
}

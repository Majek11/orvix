"use client";

import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import { PageBody, PageHeader } from "@/components/app/PageHeader";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/Skeleton";
import { Spinner } from "@/components/ui/spinner";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { billingApi, formatDay, formatMoney, type BillingStatus } from "@/lib/billingApi";

const STATUS_LABEL: Record<string, string> = {
  ACTIVE: "Renews automatically",
  NON_RENEWING: "Won't renew",
  PAST_DUE: "Payment failed: Paystack will retry",
  CANCELLED: "Cancelled",
};

export default function BillingPage() {
  const [status, setStatus] = useState<BillingStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [currency, setCurrency] = useState<string | null>(null);
  const [busy, setBusy] = useState<"checkout" | "manage" | null>(null);

  useEffect(() => {
    billingApi
      .status()
      .then((s) => {
        setStatus(s);
        setCurrency(Object.keys(s.prices)[0] ?? null);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Couldn't load your plan."));
  }, []);

  const upgrade = async () => {
    if (!currency) return;
    setBusy("checkout");
    setError(null);
    try {
      const { authorizationUrl } = await billingApi.checkout(currency);
      window.location.assign(authorizationUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't start the payment.");
      setBusy(null);
    }
  };

  const manage = async () => {
    setBusy("manage");
    setError(null);
    try {
      const { url } = await billingApi.manageLink();
      window.location.assign(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't open subscription management.");
      setBusy(null);
    }
  };

  const header = <PageHeader title="Plan and billing" description="Your plan, what it includes, and your payments." />;
  if (!status) {
    return (
      <PageBody className="max-w-4xl">
        {header}
        {error ? (
          <Alert variant="destructive">
            <AlertTitle>Something went wrong</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : (
          <Skeleton className="h-80 w-full rounded-xl" />
        )}
      </PageBody>
    );
  }

  const sub = status.subscription;
  const isPro = status.tier === "PRO";
  const startsLater = status.paidPlansStart && new Date(status.paidPlansStart) > new Date();
  const currencies = Object.keys(status.prices);

  return (
    <PageBody className="max-w-4xl">
      {header}

      {error && (
        <Alert variant="destructive">
          <AlertTitle>Something went wrong</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {status.tier === "UNRESTRICTED" && (
        <Alert>
          <AlertTitle>Early access: everything is free</AlertTitle>
          <AlertDescription>
            {startsLater
              ? `Paid plans start on ${formatDay(status.paidPlansStart)}. From then, the Free plan includes what's listed below, and Pro unlocks the rest. You can subscribe early if you like.`
              : "You have full access while Orvix is in early access. We'll give notice before paid plans begin."}
          </AlertDescription>
        </Alert>
      )}

      {isPro && sub && (
        <Card>
          <CardHeader>
            <CardTitle className="flex flex-wrap items-center gap-2">
              You&apos;re on Pro
              {sub.provider === "COMP" && <Badge variant="secondary">Granted by Orvix</Badge>}
            </CardTitle>
            <CardDescription>
              {sub.provider === "COMP"
                ? `Included until ${formatDay(sub.currentPeriodEnd)}.`
                : sub.status === "ACTIVE"
                  ? `${STATUS_LABEL.ACTIVE} on ${formatDay(sub.currentPeriodEnd)}${sub.amountMinor && sub.currency ? ` for ${formatMoney(sub.amountMinor, sub.currency)}` : ""}.`
                  : `${STATUS_LABEL[sub.status]}. Pro stays active until ${formatDay(sub.currentPeriodEnd)}.`}
            </CardDescription>
          </CardHeader>
          {sub.canManage && (
            <CardFooter>
              <Button variant="outline" onClick={manage} disabled={busy !== null}>
                {busy === "manage" && <Spinner data-icon="inline-start" />}
                Update card or cancel
              </Button>
            </CardFooter>
          )}
        </Card>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <PlanCard
          name="Free"
          price={currency ? formatMoney(0, currency) : "Free"}
          current={status.tier === "FREE"}
          features={[
            "Work in one company",
            `${status.freeMentorReplies} AI mentor replies a month`,
            "Code reviews, incidents and your engineering record",
            "Book human mentors",
          ]}
        />
        <PlanCard
          name="Pro"
          price={currency && status.prices[currency] ? `${formatMoney(status.prices[currency], currency)} / month` : "Not on sale yet"}
          current={isPro}
          features={["Everything in Free", "Work in every company", `${status.proMentorReplies} AI mentor replies a month`]}
          action={
            !isPro && status.available && currencies.length > 0 ? (
              <div className="flex w-full flex-col gap-3">
                {currencies.length > 1 && (
                  <Tabs value={currency ?? undefined} onValueChange={(v) => setCurrency(v as string)}>
                    <TabsList>
                      {currencies.map((c) => (
                        <TabsTrigger key={c} value={c}>
                          Pay in {c}
                        </TabsTrigger>
                      ))}
                    </TabsList>
                  </Tabs>
                )}
                <Button onClick={upgrade} disabled={busy !== null || !currency}>
                  {busy === "checkout" && <Spinner data-icon="inline-start" />}
                  Upgrade to Pro
                </Button>
                <p className="type-small text-muted-foreground">
                  Paid securely through Paystack by card or bank. Cancel any time; Pro stays until the end of the month you paid for.
                </p>
              </div>
            ) : undefined
          }
        />
      </div>

      {status.payments.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Payments</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>What</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {status.payments.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell>{formatDay(p.paidAt ?? p.createdAt)}</TableCell>
                    <TableCell>{p.description}</TableCell>
                    <TableCell>
                      <Badge variant={p.status === "SUCCESS" ? "secondary" : "outline"}>
                        {p.status === "SUCCESS" ? "Paid" : p.status === "REFUNDED" ? "Refunded" : "Failed"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{formatMoney(p.amountMinor, p.currency)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </PageBody>
  );
}

function PlanCard({
  name,
  price,
  features,
  current,
  action,
}: {
  name: string;
  price: string;
  features: string[];
  current: boolean;
  action?: React.ReactNode;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          {name}
          {current && <Badge variant="secondary">Your plan</Badge>}
        </CardTitle>
        <CardDescription className="type-h3 text-foreground">{price}</CardDescription>
      </CardHeader>
      <CardContent className="flex-1">
        <ul className="flex flex-col gap-2">
          {features.map((f) => (
            <li key={f} className="type-small flex items-start gap-2">
              <Check className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
              {f}
            </li>
          ))}
        </ul>
      </CardContent>
      {action && <CardFooter>{action}</CardFooter>}
    </Card>
  );
}

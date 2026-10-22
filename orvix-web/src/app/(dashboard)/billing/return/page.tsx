"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CircleCheck, Clock } from "lucide-react";
import { PageBody } from "@/components/app/PageHeader";
import { buttonVariants } from "@/components/ui/button";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Spinner } from "@/components/ui/spinner";
import { billingApi } from "@/lib/billingApi";

/** Paystack sends the browser here after checkout, with ?reference=... */
export default function BillingReturnPage() {
  return (
    <Suspense fallback={null}>
      <BillingReturn />
    </Suspense>
  );
}

function BillingReturn() {
  const reference = useSearchParams().get("reference");
  const [state, setState] = useState<"checking" | "pro" | "pending">(reference ? "checking" : "pending");
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!reference) return;
    billingApi
      .verify(reference)
      .then((s) => setState(s.tier === "PRO" ? "pro" : "pending"))
      .catch((err) => {
        setMessage(err instanceof Error ? err.message : null);
        setState("pending");
      });
  }, [reference]);

  return (
    <PageBody className="max-w-xl">
      <Empty className="border">
        <EmptyHeader>
          <EmptyMedia variant="icon">{state === "checking" ? <Spinner /> : state === "pro" ? <CircleCheck /> : <Clock />}</EmptyMedia>
          <EmptyTitle>
            {state === "checking" ? "Confirming your payment" : state === "pro" ? "You're on Pro" : "We haven't received the payment yet"}
          </EmptyTitle>
          <EmptyDescription>
            {state === "checking"
              ? "This takes a few seconds."
              : state === "pro"
                ? "Every company and the larger AI mentor allowance are yours now. A receipt is on its way from Paystack."
                : message ??
                  "If you completed the payment, it can take a minute to arrive; your plan updates by itself. If you cancelled, nothing was charged."}
          </EmptyDescription>
        </EmptyHeader>
        {state !== "checking" && (
          <EmptyContent>
            <Link href={state === "pro" ? "/today" : "/billing"} className={buttonVariants()}>
              {state === "pro" ? "Back to work" : "Plan and billing"}
            </Link>
          </EmptyContent>
        )}
      </Empty>
    </PageBody>
  );
}

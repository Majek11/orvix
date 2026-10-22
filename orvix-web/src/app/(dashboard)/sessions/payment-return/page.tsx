"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CalendarCheck, Clock } from "lucide-react";
import { PageBody } from "@/components/app/PageHeader";
import { buttonVariants } from "@/components/ui/button";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Spinner } from "@/components/ui/spinner";
import { billingApi } from "@/lib/billingApi";

/** Paystack returns here after paying for a mentor session, with ?reference=... */
export default function SessionPaymentReturnPage() {
  return (
    <Suspense fallback={null}>
      <SessionPaymentReturn />
    </Suspense>
  );
}

function SessionPaymentReturn() {
  const reference = useSearchParams().get("reference");
  const [state, setState] = useState<"checking" | "confirmed" | "pending">(reference ? "checking" : "pending");
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!reference) return;
    billingApi
      .verifySessionPayment(reference)
      .then((r) => setState(r.status === "SCHEDULED" ? "confirmed" : "pending"))
      .catch((err) => {
        setMessage(err instanceof Error ? err.message : null);
        setState("pending");
      });
  }, [reference]);

  return (
    <PageBody className="max-w-xl">
      <Empty className="border">
        <EmptyHeader>
          <EmptyMedia variant="icon">{state === "checking" ? <Spinner /> : state === "confirmed" ? <CalendarCheck /> : <Clock />}</EmptyMedia>
          <EmptyTitle>
            {state === "checking" ? "Confirming your payment" : state === "confirmed" ? "Your session is booked" : "Payment not received yet"}
          </EmptyTitle>
          <EmptyDescription>
            {state === "checking"
              ? "This takes a few seconds."
              : state === "confirmed"
                ? "Your mentor can see the session now. A receipt is on its way from Paystack."
                : message ??
                  "If you paid, it can take a minute to arrive and your session updates by itself. Unpaid bookings are released after 30 minutes."}
          </EmptyDescription>
        </EmptyHeader>
        {state !== "checking" && (
          <EmptyContent>
            <Link href="/sessions" className={buttonVariants()}>
              My sessions
            </Link>
          </EmptyContent>
        )}
      </Empty>
    </PageBody>
  );
}

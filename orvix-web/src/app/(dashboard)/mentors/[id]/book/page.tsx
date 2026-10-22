"use client";

import { use, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, ArrowUpRight, CalendarX } from "lucide-react";
import { PageBody } from "@/components/app/PageHeader";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Field, FieldDescription, FieldGroup, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/Skeleton";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import {
  fetchBookingContext,
  bookSession,
  BookingContext,
  TOPIC_LABELS,
} from "@/lib/mentorshipApi";
import { formatMoney } from "@/lib/billingApi";

/** Adds the Orvix booking reference to the calendar link as Calendly UTM tracking. */
function withBookingReference(url: string, reference: string): string {
  try {
    const u = new URL(url);
    u.searchParams.set("utm_source", "orvix");
    u.searchParams.set("utm_content", reference);
    return u.toString();
  } catch {
    return url;
  }
}

export default function BookMentorSessionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id: mentorId } = use(params);
  const router = useRouter();

  const [bookingCtx, setBookingCtx] = useState<BookingContext | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Form State
  const [topic, setTopic] = useState("SYSTEM_DESIGN");
  const [context, setContext] = useState("");
  const [linkExperience, setLinkExperience] = useState(true);

  // The time the engineer booked on the mentor's calendar.
  const [startLocal, setStartLocal] = useState("");
  const [durationMinutes, setDurationMinutes] = useState(30);
  // Sent in the calendar link and with the booking, so the signed Calendly webhook can attach the
  // real booking (time, meeting link) to this session.
  const [bookingReference] = useState(() => crypto.randomUUID());

  // Flow Step: 1 = Context Input, 2 = Provider Scheduling / Confirmation
  const [step, setStep] = useState<1 | 2>(1);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetchBookingContext(mentorId)
      .then((data) => {
        setBookingCtx(data);
        if (data.topics && data.topics.length > 0) {
          setTopic(data.topics[0]);
        }
      })
      .catch((err) => {
        setError(err.message || "Failed to load booking details.");
      })
      .finally(() => setLoading(false));
  }, [mentorId]);

  const handleContinue = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bookingCtx?.canBook) {
      setError("Booking isn't available for this mentor yet.");
      return;
    }
    setStep(2);
  };

  const handleConfirmBooking = async () => {
    if (!bookingCtx) return;
    const start = startLocal ? new Date(startLocal) : null;
    if (!start || Number.isNaN(start.getTime())) {
      setError("Enter the date and time you booked on the calendar.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const session = await bookSession(mentorId, {
        topic,
        context,
        experienceId: linkExperience && bookingCtx.activeExperience ? bookingCtx.activeExperience.id : undefined,
        bookingReference,
        scheduledStart: start.toISOString(),
        scheduledEnd: new Date(start.getTime() + durationMinutes * 60_000).toISOString(),
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
      });
      if (session.paymentUrl) {
        // Paid session: pay on Paystack; it returns to /sessions/payment-return.
        window.location.assign(session.paymentUrl);
        return;
      }
      router.push("/sessions?confirmed=true");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to confirm session booking.");
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <PageBody className="max-w-3xl">
        <Skeleton className="h-8 w-72" />
        <Skeleton className="h-80 w-full rounded-xl" />
      </PageBody>
    );
  }

  if (!bookingCtx) {
    return (
      <PageBody className="max-w-3xl">
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <CalendarX />
            </EmptyMedia>
            <EmptyTitle>Booking unavailable</EmptyTitle>
            <EmptyDescription>{error || "This mentor can't take bookings right now."}</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Link href="/mentors" className={cn(buttonVariants({ variant: "outline" }))}>
              Back to mentors
            </Link>
          </EmptyContent>
        </Empty>
      </PageBody>
    );
  }

  return (
    <PageBody className="max-w-3xl">
      <Link href={`/mentors/${mentorId}`} className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "self-start")}>
        <ArrowLeft data-icon="inline-start" />
        {bookingCtx.mentorName}&apos;s profile
      </Link>

      <div className="flex flex-col gap-1.5 border-b pb-6">
        <span className="type-small text-muted-foreground">Step {step} of 2</span>
        <h1 className="type-h2 text-foreground">Book a session with {bookingCtx.mentorName}</h1>
        <p className="type-body text-muted-foreground">Your mentor only sees the information you choose to share.</p>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertTitle>Something went wrong</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {step === 1 ? (
        <form onSubmit={handleContinue}>
          <FieldGroup>
            <FieldSet>
              <FieldLegend>What would you like help with?</FieldLegend>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3" role="group" aria-label="Topic">
                {Object.entries(TOPIC_LABELS).map(([key, label]) => (
                  <Button
                    key={key}
                    type="button"
                    variant={topic === key ? "default" : "outline"}
                    aria-pressed={topic === key}
                    onClick={() => setTopic(key)}
                    className="h-auto justify-start whitespace-normal py-2.5 text-left"
                  >
                    {label}
                  </Button>
                ))}
              </div>
            </FieldSet>

            {bookingCtx.activeExperience && (
              <Field orientation="horizontal" className="rounded-xl border bg-surface p-4">
                <input
                  type="checkbox"
                  id="linkExp"
                  checked={linkExperience}
                  onChange={(e) => setLinkExperience(e.target.checked)}
                  className="mt-0.5 size-4 shrink-0 accent-primary"
                />
                <div className="flex flex-col gap-1">
                  <FieldLabel htmlFor="linkExp">Share what you&apos;re working on: {bookingCtx.activeExperience.title}</FieldLabel>
                  <FieldDescription>During the call your mentor can see this challenge, your submission for it and its reviews.</FieldDescription>
                </div>
              </Field>
            )}

            <Field>
              <div className="flex items-center justify-between gap-3">
                <FieldLabel htmlFor="context">Tell your mentor what you&apos;re working on (optional)</FieldLabel>
                <span className="type-small text-muted-foreground">{context.length}/500</span>
              </div>
              <Textarea
                id="context"
                rows={4}
                maxLength={500}
                placeholder="Architecture details, trade-off questions or links to the code you want to discuss"
                value={context}
                onChange={(e) => setContext(e.target.value)}
              />
            </Field>

            <Button type="submit" size="lg" className="w-full sm:w-auto sm:self-end">
              Continue to scheduling
            </Button>
          </FieldGroup>
        </form>
      ) : (
        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Session summary</CardTitle>
              <CardDescription>
                {bookingCtx.mentorName} · {TOPIC_LABELS[topic] || topic}
              </CardDescription>
            </CardHeader>
            {context && (
              <CardContent>
                <p className="type-small text-muted-foreground">&ldquo;{context}&rdquo;</p>
              </CardContent>
            )}
          </Card>

          <div className="flex flex-col items-center gap-3 rounded-xl border bg-surface p-6 text-center">
            <span className="type-h3">Pick a time</span>
            <p className="type-small max-w-md text-muted-foreground">
              Choose an available time on {bookingCtx.mentorName}&apos;s calendar, then confirm the session here.
            </p>
            {bookingCtx.calendlyUrl && (
              <a href={withBookingReference(bookingCtx.calendlyUrl, bookingReference)} target="_blank" rel="noopener noreferrer" className={cn(buttonVariants({ variant: "outline" }))}>
                Open {bookingCtx.mentorName}&apos;s calendar
                <ArrowUpRight data-icon="inline-end" />
              </a>
            )}
          </div>

          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="session-start">When is your session?</FieldLabel>
              <Input
                id="session-start"
                type="datetime-local"
                required
                value={startLocal}
                onChange={(e) => setStartLocal(e.target.value)}
              />
              <FieldDescription>Use the same time you picked on the calendar, in your local time zone.</FieldDescription>
            </Field>
            <FieldSet>
              <FieldLegend variant="label">Length</FieldLegend>
              <div className="flex flex-wrap gap-2" role="group" aria-label="Session length">
                {[30, 45, 60].map((m) => (
                  <Button
                    key={m}
                    type="button"
                    variant={durationMinutes === m ? "default" : "outline"}
                    aria-pressed={durationMinutes === m}
                    onClick={() => setDurationMinutes(m)}
                  >
                    {m} minutes
                  </Button>
                ))}
              </div>
            </FieldSet>
          </FieldGroup>

          {bookingCtx?.sessionPriceMinor ? (
            <p className="type-small text-muted-foreground">
              This session costs {formatMoney(bookingCtx.sessionPriceMinor, "NGN")}. You&apos;ll pay securely through Paystack next;
              the time is held for 30 minutes. If the session is cancelled, you get a full refund.
            </p>
          ) : null}

          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <Button type="button" variant="outline" onClick={() => setStep(1)}>
              Back
            </Button>
            <Button type="button" onClick={handleConfirmBooking} disabled={submitting || !startLocal}>
              {submitting && <Spinner data-icon="inline-start" />}
              {submitting ? "Confirming" : bookingCtx?.sessionPriceMinor ? "Continue to payment" : "Confirm session"}
            </Button>
          </div>
        </div>
      )}
    </PageBody>
  );
}

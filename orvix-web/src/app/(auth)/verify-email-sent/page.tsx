"use client";

import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { Mail } from "lucide-react";
import { AuthStatusCard } from "@/components/app/AuthStatusCard";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";
import { useState, Suspense } from "react";
import { apiFetch } from "@/lib/api";

/**
 * Shown after signup, after a login attempt with an unverified email, and when the API refuses a
 * request with EMAIL_NOT_VERIFIED. Unverified accounts have no session, so resending is a public,
 * non-enumerating request by email address.
 */
function VerifyEmailSentContent() {
  const searchParams = useSearchParams();
  const knownEmail = searchParams.get("email") ?? "";
  const [email, setEmail] = useState(knownEmail);
  const [resending, setResending] = useState(false);
  const [resent, setResent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleResend = async () => {
    setResending(true);
    setError(null);
    try {
      const res = await apiFetch("/auth/resend-verification", {
        method: "POST",
        body: JSON.stringify({ email: email.trim() }),
      });
      if (res.status === 429) throw new Error("Too many requests. Please wait a minute and try again.");
      if (!res.ok) throw new Error("We couldn't send the link. Please try again.");
      setResent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "We couldn't send the link. Please try again.");
    } finally {
      setResending(false);
    }
  };

  return (
    <AuthStatusCard
      panel="verify"
      icon={Mail}
      title="Verify your email to continue"
      description={
        knownEmail ? (
          <>
            We sent a verification link to <span className="font-medium text-foreground">{knownEmail}</span>. Open it,
            then log in. The link works once and expires after 24 hours.
          </>
        ) : (
          <>Your account needs a verified email address before you can use Orvix. Open the link we emailed you, then log in.</>
        )
      }
    >
      <Link href="/login" className={cn(buttonVariants({ size: "lg" }))}>
        I&apos;ve verified, log in
      </Link>
      {!knownEmail && (
        <Input
          type="email"
          aria-label="Your email address"
          placeholder="you@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete="email"
        />
      )}
      <Button variant="ghost" onClick={handleResend} disabled={resending || resent || !email.trim()}>
        {resending && <Spinner data-icon="inline-start" />}
        {resent ? "If that address is waiting for verification, a new link is on its way" : resending ? "Sending" : "Didn't get it? Send a new link"}
      </Button>
      {error && <p role="alert" className="type-small text-destructive">{error}</p>}
      <p className="type-small text-muted-foreground">
        Check your spam folder. A new link replaces the previous one; you can request one every minute.
      </p>
    </AuthStatusCard>
  );
}

export default function VerifyEmailSentPage() {
  return (
    <Suspense fallback={null}>
      <VerifyEmailSentContent />
    </Suspense>
  );
}

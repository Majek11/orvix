"use client";

import { useState } from "react";
import Link from "next/link";
import { KeyRound, MailCheck } from "lucide-react";
import { AuthStatusCard } from "@/components/app/AuthStatusCard";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { API_BASE_URL } from "@/lib/api";
import { cn } from "@/lib/utils";

/**
 * Step 1 of password reset: request an emailed link. The response never reveals whether an
 * account exists for the address (the backend answers the same either way).
 */
export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!email.trim()) {
      setError("Enter the email address you use for Orvix.");
      return;
    }
    setStatus("sending");
    try {
      const res = await fetch(`${API_BASE_URL}/auth/password-reset/request`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });
      if (res.status === 429) throw new Error("Too many attempts. Wait a minute and try again.");
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || "Couldn't send the reset link. Try again.");
      setStatus("sent");
    } catch (err) {
      setStatus("idle");
      setError(err instanceof Error ? err.message : "Couldn't send the reset link. Try again.");
    }
  };

  if (status === "sent") {
    return (
      <AuthStatusCard panel="password"
        icon={MailCheck}
        tone="success"
        title="Check your email"
        description={
          <>
            If an account exists for <span className="font-medium text-foreground">{email.trim()}</span>, we&apos;ve sent a
            link to reset your password. It expires in an hour. Check your spam folder if it doesn&apos;t arrive in a few
            minutes.
          </>
        }
      >
        <Link href="/login" className={cn(buttonVariants({ size: "lg" }))}>
          Back to log in
        </Link>
        <Button variant="ghost" onClick={() => setStatus("idle")}>
          Use a different email
        </Button>
      </AuthStatusCard>
    );
  }

  return (
    <AuthStatusCard panel="password"
      icon={KeyRound}
      title="Reset your password"
      description="Enter the email you use for Orvix and we'll send you a link to choose a new password."
    >
      <form onSubmit={handleSubmit} noValidate>
        <FieldGroup>
          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          <Field>
            <FieldLabel htmlFor="email">Email address</FieldLabel>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              autoFocus
              required
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <FieldDescription>Signed up with GitHub? You can always log in with &ldquo;Continue with GitHub&rdquo; instead.</FieldDescription>
          </Field>
          <Button type="submit" size="lg" disabled={status === "sending"}>
            {status === "sending" && <Spinner data-icon="inline-start" />}
            Send reset link
          </Button>
        </FieldGroup>
      </form>
      <p className="type-small text-center text-muted-foreground">
        Remembered it?{" "}
        <Link href="/login" className="text-link underline underline-offset-4">
          Back to log in
        </Link>
      </p>
    </AuthStatusCard>
  );
}

"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { CheckCircle2, KeyRound, XCircle } from "lucide-react";
import { AuthStatusCard } from "@/components/app/AuthStatusCard";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { API_BASE_URL } from "@/lib/api";
import { cn } from "@/lib/utils";

function ResetPasswordForm() {
  const token = useSearchParams().get("token") ?? "";

  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [status, setStatus] = useState<"idle" | "submitting" | "success">("idle");
  const [errorMsg, setErrorMsg] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    if (password !== confirm) {
      setErrorMsg("Passwords do not match.");
      return;
    }
    setStatus("submitting");
    try {
      const res = await fetch(`${API_BASE_URL}/auth/password-reset/confirm`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, newPassword: password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.message || "Reset link is invalid or has expired.");
      }
      setStatus("success");
    } catch (err) {
      setStatus("idle");
      setErrorMsg(err instanceof Error ? err.message : "Reset link is invalid or has expired.");
    }
  };

  if (!token) {
    return (
      <AuthStatusCard panel="password"
        icon={XCircle}
        tone="danger"
        title="This reset link is incomplete"
        description="It's missing its reset token. Request a new link from the log-in page."
      >
        <Link href="/login" className={cn(buttonVariants({ size: "lg" }))}>
          Back to log in
        </Link>
      </AuthStatusCard>
    );
  }

  if (status === "success") {
    return (
      <AuthStatusCard panel="password"
        icon={CheckCircle2}
        tone="success"
        title="Password updated"
        description="Your password has been reset and your other sessions were signed out."
      >
        <Link href="/login" className={cn(buttonVariants({ size: "lg" }))}>
          Log in
        </Link>
      </AuthStatusCard>
    );
  }

  return (
    <AuthStatusCard panel="password" icon={KeyRound} title="Choose a new password">
      <form onSubmit={handleSubmit} noValidate>
        <FieldGroup>
          {errorMsg && (
            <Alert variant="destructive">
              <AlertDescription>{errorMsg}</AlertDescription>
            </Alert>
          )}
          <Field>
            <FieldLabel htmlFor="newPassword">New password</FieldLabel>
            <Input
              id="newPassword"
              type="password"
              autoComplete="new-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <FieldDescription>At least 8 characters, with an uppercase letter, a lowercase letter and a number.</FieldDescription>
          </Field>
          <Field>
            <FieldLabel htmlFor="confirmPassword">Confirm password</FieldLabel>
            <Input
              id="confirmPassword"
              type="password"
              autoComplete="new-password"
              required
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
            />
          </Field>
          <Button type="submit" size="lg" disabled={status === "submitting"}>
            {status === "submitting" && <Spinner data-icon="inline-start" />}
            Reset password
          </Button>
        </FieldGroup>
      </form>
    </AuthStatusCard>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={null}>
      <ResetPasswordForm />
    </Suspense>
  );
}

"use client";

import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { Mail } from "lucide-react";
import { AuthStatusCard } from "@/components/app/AuthStatusCard";
import { Button, buttonVariants } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";
import { useState, Suspense } from "react";
import { API_BASE_URL } from "@/lib/api";

function VerifyEmailSentContent() {
  const searchParams = useSearchParams();
  const email = searchParams.get("email") || "your email";
  const [resending, setResending] = useState(false);
  const [resent, setResent] = useState(false);

  const handleResend = async () => {
    setResending(true);
    try {
      // Resend the verification email (not a password reset). This endpoint is authenticated;
      // the just-signed-up user's token is in the orvix_token cookie.
      const token = document.cookie.match(/(?:^|;)\s*orvix_token\s*=\s*([^;]+)/)?.[1];
      await fetch(`${API_BASE_URL}/auth/resend-verification`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });
      setResent(true);
    } catch (err) {
      console.error("Resend error", err);
    } finally {
      setResending(false);
    }
  };

  return (
    <AuthStatusCard panel="verify"
      icon={Mail}
      title="Check your inbox"
      description={
        <>
          We sent a verification link to <span className="font-medium text-foreground">{email}</span>. Open it to confirm your
          account.
        </>
      }
    >
      <Link href="/onboarding" className={cn(buttonVariants({ size: "lg" }))}>
        Continue
      </Link>
      <Button variant="ghost" onClick={handleResend} disabled={resending || resent}>
        {resending && <Spinner data-icon="inline-start" />}
        {resent ? "Verification link sent again" : resending ? "Sending" : "Didn't get it? Resend the link"}
      </Button>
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

"use client";

import { useEffect, useState, use } from "react";
import { API_BASE_URL } from "@/lib/api";
import Link from "next/link";
import { CheckCircle2, Loader2, XCircle } from "lucide-react";
import { AuthStatusCard } from "@/components/app/AuthStatusCard";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export default function VerifyEmailConfirmPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = use(params);

  const [status, setStatus] = useState<"verifying" | "success" | "error">("verifying");
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    if (!token) return;

    const verify = async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/auth/verify-email/${token}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
        });

        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.message || "Failed to verify email.");
        }

        setStatus("success");
      } catch (err) {
        setStatus("error");
        setErrorMsg((err instanceof Error && err.message) || "Verification link is invalid or has expired.");
      }
    };

    verify();
  }, [token]);

  if (status === "verifying") {
    return <AuthStatusCard panel="verify" icon={Loader2} spin title="Verifying your email" description="This only takes a moment." />;
  }

  if (status === "success") {
    return (
      <AuthStatusCard panel="verified" icon={CheckCircle2} tone="success" title="Email verified" description="Your account is confirmed.">
        <Link href="/onboarding" className={cn(buttonVariants({ size: "lg" }))}>
          Continue
        </Link>
      </AuthStatusCard>
    );
  }

  return (
    <AuthStatusCard panel="verify" icon={XCircle} tone="danger" title="This link didn't work" description={errorMsg}>
      <Link href="/login" className={cn(buttonVariants({ size: "lg" }))}>
        Back to log in
      </Link>
    </AuthStatusCard>
  );
}

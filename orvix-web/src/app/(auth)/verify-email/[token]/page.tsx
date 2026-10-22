"use client";

import { useEffect, useRef, useState, use } from "react";
import { apiFetch } from "@/lib/api";
import Link from "next/link";
import { CheckCircle2, Loader2, XCircle } from "lucide-react";
import { AuthStatusCard } from "@/components/app/AuthStatusCard";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export default function VerifyEmailConfirmPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = use(params);

  const [status, setStatus] = useState<"verifying" | "success" | "error">("verifying");
  const [errorMsg, setErrorMsg] = useState("");
  // Verification links are single-use: send the request once, even if React runs the effect twice.
  const started = useRef(false);

  useEffect(() => {
    if (!token || started.current) return;
    started.current = true;

    const verify = async () => {
      try {
        const res = await apiFetch(`/auth/verify-email/${encodeURIComponent(token)}`, { method: "POST" });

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
      <AuthStatusCard panel="verified" icon={CheckCircle2} tone="success" title="Email verified" description="Your account is confirmed. Log in to get started.">
        <Link href="/login" className={cn(buttonVariants({ size: "lg" }))}>
          Log in
        </Link>
      </AuthStatusCard>
    );
  }

  return (
    <AuthStatusCard panel="verify" icon={XCircle} tone="danger" title="This link didn't work" description={errorMsg}>
      <Link href="/verify-email-sent" className={cn(buttonVariants({ size: "lg" }))}>
        Get a new link
      </Link>
    </AuthStatusCard>
  );
}

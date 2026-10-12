"use client";

import { useEffect, useState, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { API_BASE_URL } from "@/lib/api";
import Link from "next/link";
import { Loader2, XCircle } from "lucide-react";
import { AuthStatusCard } from "@/components/app/AuthStatusCard";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

function GitHubCallbackContent() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const code = searchParams.get("code");
  const state = searchParams.get("state");

  const [error, setError] = useState("");
  const missingParams = !code || !state;

  useEffect(() => {
    if (!code || !state) return;

    const processGitHubLogin = async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/github/login/callback`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ code, state }),
        });

        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.message || "GitHub authentication failed.");
        }

        // Store tokens & user metadata (SameSite=Strict; Secure on HTTPS).
        const cookieSuffix = `path=/; SameSite=Strict${location.protocol === "https:" ? "; Secure" : ""}`;
        document.cookie = `orvix_token=${data.token}; ${cookieSuffix}; max-age=86400`;
        document.cookie = `orvix_refresh_token=${data.refreshToken}; ${cookieSuffix}; max-age=604800`;

        if (data.firstName) {
          localStorage.setItem("orvix_user_name", `${data.firstName} ${data.lastName}`);
        }

        // Redirect to onboarding/workspace
        router.push("/onboarding");
      } catch (err) {
        setError((err instanceof Error && err.message) || "Failed to complete GitHub sign in.");
      }
    };

    processGitHubLogin();
  }, [code, state, router]);

  const failure = missingParams ? "GitHub didn't return the details needed to sign you in. Please try again." : error;

  if (failure) {
    return (
      <AuthStatusCard panel="github" icon={XCircle} tone="danger" title="GitHub sign-in didn't complete" description={failure}>
        <Link href="/login" className={cn(buttonVariants({ size: "lg" }))}>
          Back to log in
        </Link>
      </AuthStatusCard>
    );
  }

  return <AuthStatusCard panel="github" icon={Loader2} spin title="Signing you in with GitHub" description="This only takes a moment." />;
}

export default function GitHubCallbackPage() {
  return (
    <Suspense fallback={null}>
      <GitHubCallbackContent />
    </Suspense>
  );
}

"use client";

import { useEffect, useState, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { API_BASE_URL } from "@/lib/api";
import { RefreshCw, XCircle } from "lucide-react";
import Link from "next/link";

function GitHubCallbackContent() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const code = searchParams.get("code");
  const state = searchParams.get("state");

  const [error, setError] = useState("");

  useEffect(() => {
    if (!code || !state) {
      setError("Missing OAuth code or state parameter.");
      return;
    }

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
      } catch (err: any) {
        setError(err.message || "Failed to complete GitHub sign in.");
      }
    };

    processGitHubLogin();
  }, [code, state, router]);

  if (error) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-2xl border border-gray-100 shadow-xl p-8 text-center space-y-6">
          <div className="w-16 h-16 bg-red-50 text-red-600 rounded-2xl flex items-center justify-center mx-auto">
            <XCircle className="w-8 h-8" />
          </div>
          <div className="space-y-2">
            <h1 className="text-xl font-bold text-gray-900">GitHub Login Failed</h1>
            <p className="text-sm text-red-600 font-medium">{error}</p>
          </div>
          <Link
            href="/login"
            className="w-full h-11 bg-gray-900 text-white rounded-xl text-xs font-bold uppercase tracking-widest flex items-center justify-center gap-2 hover:bg-black transition-colors"
          >
            Return to Login
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white rounded-2xl border border-gray-100 shadow-xl p-8 text-center space-y-6">
        <div className="w-16 h-16 bg-blue-50 text-[#266DF0] rounded-2xl flex items-center justify-center mx-auto animate-bounce">
          <RefreshCw className="w-8 h-8 animate-spin" />
        </div>
        <div className="space-y-2">
          <h1 className="text-xl font-bold text-gray-900">Signing in with GitHub...</h1>
          <p className="text-sm text-gray-500">Authenticating your developer profile and setting up your workspace.</p>
        </div>
      </div>
    </div>
  );
}

export default function GitHubCallbackPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-sm text-gray-500">Connecting to GitHub...</div>
      </div>
    }>
      <GitHubCallbackContent />
    </Suspense>
  );
}

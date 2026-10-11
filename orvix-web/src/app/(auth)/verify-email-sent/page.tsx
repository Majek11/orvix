"use client";

import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { Mail, ArrowRight, ShieldCheck, RefreshCw } from "lucide-react";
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
    } catch (e) {
      console.error("Resend error", e);
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white rounded-2xl border border-gray-100 shadow-xl p-8 text-center space-y-6">
        <div className="w-16 h-16 bg-blue-50 text-[#266DF0] rounded-2xl flex items-center justify-center mx-auto shadow-inner">
          <Mail className="w-8 h-8" />
        </div>

        <div className="space-y-2">
          <h1 className="text-2xl font-bold text-gray-900">Check your inbox</h1>
          <p className="text-sm text-gray-500 max-w-xs mx-auto">
            We sent a verification link to <span className="font-semibold text-gray-800 font-mono">{email}</span>.
          </p>
        </div>

        <div className="bg-blue-50/50 border border-blue-100 rounded-xl p-4 text-xs text-blue-900 text-left flex items-start gap-3">
          <ShieldCheck className="w-5 h-5 text-[#266DF0] shrink-0 mt-0.5" />
          <p>
            Please click the link in your email to verify your account. Once verified, you will have unrestricted platform access.
          </p>
        </div>

        <div className="space-y-3 pt-2">
          <Link
            href="/onboarding"
            className="w-full h-11 bg-[#266DF0] text-white rounded-xl text-xs font-bold uppercase tracking-widest flex items-center justify-center gap-2 hover:bg-blue-600 transition-colors shadow-md shadow-blue-500/20"
          >
            <span>Continue to Workspace</span>
            <ArrowRight className="w-4 h-4" />
          </Link>

          <button
            onClick={handleResend}
            disabled={resending || resent}
            className="text-xs text-gray-500 hover:text-gray-900 transition-colors flex items-center justify-center gap-1.5 mx-auto font-medium"
          >
            {resending ? (
              <>
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                <span>Resending...</span>
              </>
            ) : resent ? (
              <span className="text-emerald-600 font-semibold">Verification link resent!</span>
            ) : (
              <span>Didn't receive an email? <strong className="text-[#266DF0]">Resend link</strong></span>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function VerifyEmailSentPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-sm text-gray-500">Loading...</div>
      </div>
    }>
      <VerifyEmailSentContent />
    </Suspense>
  );
}

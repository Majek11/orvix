"use client";

import { useEffect, useState, use } from "react";
import { useRouter } from "next/navigation";
import { API_BASE_URL } from "@/lib/api";
import Link from "next/link";
import { CheckCircle2, XCircle, RefreshCw, ArrowRight } from "lucide-react";

export default function VerifyEmailConfirmPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = use(params);
  const router = useRouter();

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
      } catch (err: any) {
        setStatus("error");
        setErrorMsg(err.message || "Verification link is invalid or has expired.");
      }
    };

    verify();
  }, [token]);

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white rounded-2xl border border-gray-100 shadow-xl p-8 text-center space-y-6">
        
        {status === "verifying" && (
          <div className="space-y-4 py-8">
            <div className="w-16 h-16 bg-blue-50 text-[#266DF0] rounded-2xl flex items-center justify-center mx-auto animate-bounce">
              <RefreshCw className="w-8 h-8 animate-spin" />
            </div>
            <h1 className="text-xl font-bold text-gray-900">Verifying your email...</h1>
            <p className="text-sm text-gray-500">Please wait while we confirm your account security.</p>
          </div>
        )}

        {status === "success" && (
          <div className="space-y-6 py-4">
            <div className="w-16 h-16 bg-emerald-50 text-emerald-600 rounded-2xl flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <div className="space-y-2">
              <h1 className="text-2xl font-bold text-gray-900">Email Verified!</h1>
              <p className="text-sm text-gray-500 max-w-xs mx-auto">
                Your email has been confirmed. Your account is now fully active.
              </p>
            </div>

            <Link
              href="/onboarding"
              className="w-full h-11 bg-[#266DF0] text-white rounded-xl text-xs font-bold uppercase tracking-widest flex items-center justify-center gap-2 hover:bg-blue-600 transition-colors shadow-md shadow-blue-500/20"
            >
              <span>Continue to Platform</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        )}

        {status === "error" && (
          <div className="space-y-6 py-4">
            <div className="w-16 h-16 bg-red-50 text-red-600 rounded-2xl flex items-center justify-center mx-auto">
              <XCircle className="w-8 h-8" />
            </div>
            <div className="space-y-2">
              <h1 className="text-2xl font-bold text-gray-900">Verification Failed</h1>
              <p className="text-sm text-red-600 font-medium max-w-xs mx-auto">
                {errorMsg}
              </p>
            </div>

            <div className="pt-2 space-y-3">
              <Link
                href="/login"
                className="w-full h-11 bg-gray-900 text-white rounded-xl text-xs font-bold uppercase tracking-widest flex items-center justify-center gap-2 hover:bg-black transition-colors"
              >
                <span>Back to Login</span>
              </Link>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}

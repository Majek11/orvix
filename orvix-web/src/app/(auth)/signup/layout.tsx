import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Create your account",
  description: "Create a free Orvix account and start practising the decisions backend engineers make.",
  alternates: { canonical: "/signup" },
};

export default function SignupLayout({ children }: { children: React.ReactNode }) {
  return children;
}

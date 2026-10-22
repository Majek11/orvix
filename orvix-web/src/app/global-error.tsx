"use client";

import { useEffect } from "react";
import "./globals.css";
import { reportError } from "@/lib/monitoring/report";

/**
 * Last-resort boundary for errors in the root layout itself. It replaces the whole document,
 * so it brings its own <html>/<body> and stays deliberately simple.
 */
export default function GlobalError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  useEffect(() => {
    reportError(error);
  }, [error]);

  return (
    <html lang="en">
      <body className="flex min-h-screen items-center bg-background px-4 font-sans text-foreground sm:px-8">
        <title>Something went wrong | Orvix</title>
        <main className="mx-auto w-full max-w-[1160px]">
          <p className="text-lg font-semibold tracking-tight">
            <span className="text-primary">{"//"}</span> Orvix
          </p>
          <h1 className="type-h1 mt-10 max-w-[18ch]">Orvix hit an unexpected error</h1>
          <p className="type-lead mt-6 max-w-[52ch] text-muted-foreground">
            Try again in a moment. If it keeps happening, email hello@useorvix.site
            {error.digest ? ` and include reference ${error.digest}` : ""}.
          </p>
          <button
            type="button"
            onClick={() => retry()}
            className="mt-10 inline-flex h-10 items-center rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary-active"
          >
            Try again
          </button>
        </main>
      </body>
    </html>
  );
}

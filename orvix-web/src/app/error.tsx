"use client";

import { useEffect } from "react";
import Link from "next/link";
import { RotateCcw } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { mailto } from "@/lib/site-config";
import { reportError } from "@/lib/monitoring/report";

/** Shown when a page crashes. Production errors carry a digest we can match in server logs. */
export default function ErrorPage({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  useEffect(() => {
    console.error(error);
    reportError(error);
  }, [error]);

  const reference = error.digest ? `Reference: ${error.digest}` : null;

  return (
    <main id="main" className="mx-auto flex min-h-[70vh] w-full max-w-[1160px] flex-col justify-center px-4 py-24 sm:px-8">
      <h1 className="type-h1 max-w-[18ch]">Something went wrong on this page</h1>
      <p className="type-lead mt-6 max-w-[52ch] text-muted-foreground">
        It&apos;s not you. Try again, and if it keeps happening, tell us what you were doing so we can fix it.
      </p>
      <div className="mt-10 flex flex-wrap gap-3">
        <Button size="lg" onClick={() => retry()}>
          <RotateCcw data-icon="inline-start" />
          Try again
        </Button>
        <Link href="/" className={cn(buttonVariants({ size: "lg", variant: "outline" }))}>
          Go to the homepage
        </Link>
        <a href={mailto(`Error report${error.digest ? ` ${error.digest}` : ""}`)} className={cn(buttonVariants({ size: "lg", variant: "ghost" }))}>
          Report the problem
        </a>
      </div>
      {reference && <p className="type-code mt-8 text-muted-foreground">{reference}</p>}
    </main>
  );
}

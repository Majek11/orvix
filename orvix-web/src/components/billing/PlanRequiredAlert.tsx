import Link from "next/link";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { ApiError } from "@/lib/api";

/** True when the API refused because the action needs Pro (HTTP 402, PLAN_REQUIRED). */
export function isPlanRequired(err: unknown): boolean {
  return err instanceof ApiError && err.code === "PLAN_REQUIRED";
}

/** The API's explanation plus a way to upgrade. */
export function PlanRequiredAlert({ message }: { message: string }) {
  return (
    <Alert>
      <AlertTitle>This needs Pro</AlertTitle>
      <AlertDescription>
        {message}{" "}
        <Link href="/billing" className="font-medium text-link underline-offset-4 hover:underline">
          See plans
        </Link>
      </AlertDescription>
    </Alert>
  );
}

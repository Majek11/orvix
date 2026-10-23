import { cn } from "@/lib/utils";

/** A company's profile as the API sends it with catalog, company and onboarding responses. */
export interface CompanyBrand {
  tagline: string | null;
  brandColor: string | null;
  headquarters: string | null;
  foundedYear: number | null;
  employeeCount: string | null;
  stage: string | null;
  customers: string | null;
  techStack: string[];
  values: string[];
}

/** "Parley AI" -> "PA", "Haulr" -> "HA". */
export function monogram(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) return (words[0][0] + words[1][0]).toUpperCase();
  return name.trim().slice(0, 2).toUpperCase();
}

const SIZES = {
  sm: "size-7 rounded-md text-[11px]",
  md: "size-10 rounded-lg text-sm",
  lg: "size-14 rounded-xl text-lg",
} as const;

/**
 * The company's mark: its monogram in white on its brand colour (companies are fictional, so the
 * mark is generated, never a real logo). Brand colours are validated to keep white text at 4.5:1.
 */
export function CompanyMark({
  name,
  color,
  size = "md",
  className,
}: {
  name: string;
  color: string | null | undefined;
  size?: keyof typeof SIZES;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={cn("grid shrink-0 place-items-center font-semibold tracking-tight text-white", SIZES[size], !color && "bg-primary", className)}
      style={color ? { backgroundColor: color } : undefined}
    >
      {monogram(name)}
    </span>
  );
}

/** "Lagos, Nigeria · Founded 2018 · 201-500 people · Series B" (only the parts that are known). */
export function companyFacts(brand: Pick<CompanyBrand, "headquarters" | "foundedYear" | "employeeCount" | "stage"> | null | undefined): string {
  if (!brand) return "";
  return [
    brand.headquarters,
    brand.foundedYear ? `Founded ${brand.foundedYear}` : null,
    brand.employeeCount ? `${brand.employeeCount} people` : null,
    brand.stage,
  ]
    .filter(Boolean)
    .join(" · ");
}

/** Public company details used by the legal, contact and careers pages. Edit here, nowhere else. */
export const SITE = {
  name: "Orvix",
  url: "https://useorvix.site",
  contactEmail: "hello@useorvix.site",
  country: "Nigeria",
  /**
   * Registered company name and RC number, shown in the Privacy Policy and Terms once set.
   * Leave null until confirmed; never put a guess here.
   */
  legalEntityName: null as string | null,
  registrationNumber: null as string | null,
  legalLastUpdated: "12 October 2026",
} as const;

export function mailto(subject: string) {
  return `mailto:${SITE.contactEmail}?subject=${encodeURIComponent(subject)}`;
}

/** "Orvix" or "Orvix (operated by X Ltd, RC 123)" once the registered details are filled in. */
export function operatorDescription() {
  if (!SITE.legalEntityName) return `${SITE.name}, a company registered in ${SITE.country}`;
  const rc = SITE.registrationNumber ? `, RC ${SITE.registrationNumber}` : "";
  return `${SITE.name}, a trading name of ${SITE.legalEntityName}${rc}, a company registered in ${SITE.country}`;
}

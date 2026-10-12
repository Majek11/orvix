export const SITE_URL = "https://useorvix.site";

/**
 * Official Orvix profiles. Add each URL here once the account exists (LinkedIn company page,
 * X, GitHub organisation, YouTube, Product Hunt, Crunchbase…). These become `sameAs` links,
 * which is how search engines learn that "Orvix" is this site and not ORIX or Orvixo.
 * Never list a profile you don't control.
 */
export const SOCIAL_PROFILES: string[] = [];

const ORGANIZATION_ID = `${SITE_URL}/#organization`;

function JsonLd({ data }: { data: Record<string, unknown> }) {
  // Escape "<" so the JSON can never close the script tag.
  const json = JSON.stringify(data).replace(/</g, "\\u003c");
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />;
}

/** Site-wide: who Orvix is and what the website is. Rendered once in the root layout. */
export function OrganizationJsonLd() {
  return (
    <JsonLd
      data={{
        "@context": "https://schema.org",
        "@graph": [
          {
            "@type": "Organization",
            "@id": ORGANIZATION_ID,
            name: "Orvix",
            url: SITE_URL,
            logo: { "@type": "ImageObject", url: `${SITE_URL}/icon-512.png`, width: 512, height: 512 },
            description:
              "Orvix is a learning platform where backend engineers practise real engineering work: incidents, architecture decisions, code reviews and mentorship.",
            ...(SOCIAL_PROFILES.length > 0 && { sameAs: SOCIAL_PROFILES }),
          },
          {
            "@type": "WebSite",
            "@id": `${SITE_URL}/#website`,
            name: "Orvix",
            url: SITE_URL,
            publisher: { "@id": ORGANIZATION_ID },
            inLanguage: "en",
          },
        ],
      }}
    />
  );
}

/** Homepage: Orvix as a free web application. No ratings or reviews until real ones exist. */
export function SoftwareApplicationJsonLd() {
  return (
    <JsonLd
      data={{
        "@context": "https://schema.org",
        "@type": "SoftwareApplication",
        name: "Orvix",
        url: SITE_URL,
        applicationCategory: "EducationalApplication",
        operatingSystem: "Web",
        description:
          "Practise backend engineering through realistic challenges, engineering decisions, code submissions, reviews and mentorship.",
        offers: { "@type": "Offer", price: "0", priceCurrency: "USD", description: "Free during early access" },
        publisher: { "@id": ORGANIZATION_ID },
      }}
    />
  );
}

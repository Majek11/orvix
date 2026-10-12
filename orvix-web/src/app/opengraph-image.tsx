import { ImageResponse } from "next/og";

// Shared-link card for every page that doesn't define its own (1200×630, the size platforms crop to).
export const alt = "Orvix — Engineering is more than writing code";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "72px 80px",
          background: "radial-gradient(80% 90% at 20% 0%, rgba(38,109,240,0.28), transparent 70%), #121418",
          color: "#e8ebf0",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <svg width="64" height="64" viewBox="0 0 64 64">
            <rect width="64" height="64" rx="14" fill="#266DF0" />
            <polygon points="18,46 24,46 34,18 28,18" fill="#fff" />
            <polygon points="31,46 37,46 47,18 41,18" fill="#fff" />
          </svg>
          <span style={{ fontSize: 44, fontWeight: 700, letterSpacing: "-0.02em" }}>Orvix</span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
          <span style={{ fontSize: 76, fontWeight: 700, lineHeight: 1.05, letterSpacing: "-0.035em", maxWidth: 900 }}>
            Engineering is more than writing code
          </span>
          <span style={{ fontSize: 30, color: "#8b93a1", maxWidth: 900, lineHeight: 1.4 }}>
            Practise real backend engineering: challenges, decisions, code reviews and mentorship.
          </span>
        </div>

        <span style={{ fontSize: 26, color: "#6ea0fa" }}>useorvix.site</span>
      </div>
    ),
    size
  );
}

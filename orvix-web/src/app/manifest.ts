import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Orvix",
    short_name: "Orvix",
    description: "Practise real backend engineering: challenges, decisions, reviews and mentorship.",
    start_url: "/today",
    display: "standalone",
    background_color: "#fbfbfc",
    theme_color: "#266df0",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}

import type { MetadataRoute } from "next";

const BASE = "https://useorvix.site";

/** Public marketing pages only; app pages require an account. */
export default function sitemap(): MetadataRoute.Sitemap {
  return ["", "/program", "/pricing", "/about", "/careers", "/contact", "/privacy", "/terms", "/signup", "/login"].map((path) => ({
    url: `${BASE}${path}`,
    changeFrequency: "monthly",
    priority: path === "" ? 1 : 0.6,
  }));
}

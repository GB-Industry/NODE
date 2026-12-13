import type { MetadataRoute } from "next";
import { SITE_URL as siteUrl } from "@/lib/site-url";

export default function sitemap(): MetadataRoute.Sitemap {
  const languages = { ko: siteUrl, en: `${siteUrl}/en` };
  return [
    { url: siteUrl, changeFrequency: "weekly", priority: 1, alternates: { languages } },
    { url: languages.en, changeFrequency: "weekly", priority: 0.8, alternates: { languages } },
  ];
}

import type { MetadataRoute } from "next";
export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: "https://blue-energy-store.vercel.app", changeFrequency: "weekly", priority: 1 }];
}

import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
    },
    sitemap: "https://voiceproonline.ru/sitemap.xml",
    host: "https://voiceproonline.ru",
  };
}
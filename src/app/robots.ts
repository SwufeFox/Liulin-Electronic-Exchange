import type { MetadataRoute } from "next";
import { env } from "@/lib/env";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/login", "/register", "/publish", "/api/", "/go/", "/files/"],
      },
    ],
    sitemap: `${env.siteUrl}/sitemap.xml`,
  };
}
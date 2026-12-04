import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  const indexable = process.env.ZESTY_INDEXABLE === "1";
  return {
    rules: indexable ? [{ userAgent: "*", allow: "/", disallow: ["/admin", "/api"] }] : [{ userAgent: "*", disallow: "/" }],
    ...(indexable ? { host: SITE_URL } : {}),
  };
}

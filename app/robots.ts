import type { MetadataRoute } from "next";
import { baseUrl } from "@/lib/site";
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/class-admin", "/api/", "/onboarding", "/feed", "/dashboard", "/notifications", "/profile/", "/search", "/blog/write"] }, sitemap: baseUrl + "/sitemap.xml" };
}

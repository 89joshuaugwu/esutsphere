import { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const baseUrl = "https://esutsphere.vercel.app";
  return {
    rules: {
      userAgent: "*",
      allow: [
        "/",
        "/feed",
        "/blog",
        "/blog/",
        "/library",
        "/library/",
        "/search",
        "/explore",
        "/profile/",
      ],
      disallow: [
        "/admin",
        "/admin/",
        "/class-admin",
        "/class-admin/",
        "/api",
        "/api/",
        "/onboarding",
        "/onboarding/",
      ],
    },
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}

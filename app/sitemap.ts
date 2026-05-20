import { MetadataRoute } from "next";
import { db } from "@/lib/firebase";
import { collection, getDocs, limit, query } from "firebase/firestore";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = "https://esutsphere.vercel.app";

  // Static routes
  const routes = [
    "",
    "/feed",
    "/blog",
    "/library",
    "/login",
    "/signup",
    "/search",
    "/explore",
    "/notifications",
    "/dashboard",
    "/about",
    "/contact",
    "/privacy",
    "/terms",
  ].map((route) => ({
    url: `${baseUrl}${route}`,
    lastModified: new Date(),
    changeFrequency: "daily" as const,
    priority: route === "" ? 1.0 : 0.8,
  }));

  const blogUrls: MetadataRoute.Sitemap = [];
  const docUrls: MetadataRoute.Sitemap = [];

  try {
    // Dynamically fetch recent blogs
    const blogSnap = await getDocs(query(collection(db, "posts"), limit(100)));
    blogSnap.docs.forEach((doc) => {
      const data = doc.data();
      if (data.slug) {
        blogUrls.push({
          url: `${baseUrl}/blog/${data.slug}`,
          lastModified: data.updatedAt?.toDate?.() || data.createdAt?.toDate?.() || new Date(),
          changeFrequency: "weekly" as const,
          priority: 0.6,
        });
      }
    });

    // Dynamically fetch recent documents
    const docSnap = await getDocs(query(collection(db, "documents"), limit(100)));
    docSnap.docs.forEach((doc) => {
      docUrls.push({
        url: `${baseUrl}/library/${doc.id}`,
        lastModified: doc.data().createdAt?.toDate?.() || new Date(),
        changeFrequency: "weekly" as const,
        priority: 0.5,
      });
    });
  } catch (error) {
    console.error("Error generating sitemap dynamic URLs:", error);
  }

  return [...routes, ...blogUrls, ...docUrls];
}

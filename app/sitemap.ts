import type { MetadataRoute } from "next";
import { baseUrl } from "@/lib/site";

// Never enumerate private documents, student profiles or draft posts.
export default function sitemap(): MetadataRoute.Sitemap {
  return ["", "/library", "/blog", "/explore", "/about", "/contact", "/privacy", "/terms"].map(route => ({
    url: baseUrl + route, changeFrequency: "weekly", priority: route === "" ? 1 : 0.7
  }));
}

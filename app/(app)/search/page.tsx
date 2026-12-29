"use client";
import { SectionHead, Empty, Person } from "@/components/ui/Workspace";
import { ChevronRight } from "lucide-react";
import { useState, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { Search, FileText, Users, PenLine } from "lucide-react";
import { collection, query, getDocs, limit, orderBy } from "firebase/firestore";
import { suggestMembers, type MemberSuggestion } from "@/lib/api-client";
import type { Post, Document } from "@/types";
import { useAuth } from "@/hooks/useAuth";
import { isContentVisible } from "@/lib/privacy";
import { db } from "@/lib/firebase";

export default function SearchPage() {
  const { user } = useAuth();
  const searchParams = useSearchParams();
  const q = (searchParams.get("q") || "").trim().slice(0, 120);
  const [failed, fail] = useState(false);

  const [activeTab, setActiveTab] = useState<"all" | "posts" | "users" | "documents">("all");
  const [isLoading, setIsLoading] = useState(false);
  const [results, setResults] = useState<{
    users: MemberSuggestion[];
    posts: Post[];
    documents: Document[];
  }>({ users: [], posts: [], documents: [] });

  useEffect(() => {
    if (!q) return;

    let current = true;
    const fetchResults = async () => {
      setIsLoading(true);
      fail(false);
      try {
        const queryText = q.toLowerCase();

        const usersData = await suggestMembers(queryText.replace(/^@/, ""));
        // 2. Fetch Posts
        const postsRef = collection(db, "posts");
        const qPosts = query(postsRef, orderBy("createdAt", "desc"), limit(60));
        const postsSnap = await getDocs(qPosts);
        // Client side filter since Firestore lacks full text search
        const postsData = postsSnap.docs
          .map((doc) => ({ id: doc.id, ...doc.data() }) as Post)
          .filter(
            (p) =>
              p.title?.toLowerCase().includes(queryText) ||
              p.content?.toLowerCase().includes(queryText) ||
              p.tags?.some((t) => t.toLowerCase().includes(queryText)),
          );

        // 3. Fetch Documents
        const docsRef = collection(db, "documents");
        const qDocs = query(docsRef, orderBy("createdAt", "desc"), limit(60));
        const docsSnap = await getDocs(qDocs);
        const docsData = docsSnap.docs
          .map((doc) => ({ id: doc.id, ...doc.data() }) as Document)
          .filter(
            (d) =>
              d.title?.toLowerCase().includes(queryText) ||
              d.courseCode?.toLowerCase().replaceAll(" ", "").includes(queryText.replaceAll(" ", "")),
          );

        if (!current) return;
        setResults({
          users: usersData,
          posts: postsData.filter((d) => d.isPublished !== false && isContentVisible(d, user)),
          documents: docsData.filter((d) => d.isApproved !== false && isContentVisible(d, user)),
        });
      } catch (error) {
        if (current) fail(true);
        console.error("Search error:", error);
      } finally {
        if (current) setIsLoading(false);
      }
    };

    const timer = setTimeout(fetchResults, 150);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [q, user]);

  const groups = [
    {
      id: "documents",
      label: "Library",
      icon: FileText,
      entries: results.documents.map((d) => ({
        name: d.title,
        detail: d.courseCode,
        href: "/library/" + d.id,
        image: "",
      })),
    },
    {
      id: "posts",
      label: "Articles",
      icon: PenLine,
      entries: results.posts.map((p) => ({
        name: p.title,
        detail: p.authorName,
        href: "/blog/" + (p.slug || p.id),
        image: "",
      })),
    },
    {
      id: "users",
      label: "People",
      icon: Users,
      entries: results.users.map((u) => ({
        name: u.displayName,
        detail: "@" + u.username,
        href: "/profile/" + u.username,
        image: u.profilePicture,
      })),
    },
  ] as const;
  const shown = groups.filter((g) => (activeTab === "all" || g.id === activeTab) && g.entries.length);
  return (
    <div className="alerts-page">
      <SectionHead
        title="Search campus"
        description="Find recent articles and study materials or look up a username."
      />
      <form className="campus-form" action="/search" role="search">
        <input
          key={q}
          aria-label="Search campus content"
          type="search"
          name="q"
          placeholder="Course, topic or @username"
          defaultValue={q}
          required
          maxLength={120}
        />
        <button className="ws-btn" aria-label="Search">
          <Search size={20} />
        </button>
      </form>
      <div className="ws-tabs">
        <button aria-pressed={activeTab === "all"} onClick={() => setActiveTab("all")}>
          All
        </button>
        {groups.map((g) => (
          <button key={g.id} aria-pressed={g.id === activeTab} onClick={() => setActiveTab(g.id)}>
            {g.label}
            {q && " (" + g.entries.length + ")"}
          </button>
        ))}
      </div>
      {isLoading ? (
        <p role="status">Searching…</p>
      ) : !q ? (
        <Empty
          icon={Search}
          title="Start with a course code"
          hint="Try CSC 301 or type the first letters of a username."
        />
      ) : failed ? (
        <Empty icon={Search} title="Search is unavailable" hint="Check your connection and try again." />
      ) : !shown.length ? (
        <Empty
          icon={Search}
          title={`No matches for “${q}”`}
          hint="Try a shorter word, a different course code or another category."
        />
      ) : (
        shown.map((g) => (
          <section key={g.id}>
            <h2>{g.label}</h2>
            <div className="ws-box overflow-hidden">
              {g.entries.map((entry) => (
                <Link className="ws-row" href={entry.href} key={entry.href}>
                  {g.id === "users" ? <Person src={entry.image} name={entry.name} /> : <g.icon size={19} />}
                  <div>
                    <strong>{entry.name}</strong>
                    <small>{entry.detail}</small>
                  </div>
                  <ChevronRight size={18} />
                </Link>
              ))}
            </div>
          </section>
        ))
      )}
    </div>
  );
}

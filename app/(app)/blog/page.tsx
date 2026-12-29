"use client";
import { useState, useMemo, useRef, useEffect, useEffectEvent } from "react";
import Link from "next/link";
import PageHeading from "@/components/layout/PageHeading";
import { firebaseReady } from "@/lib/firebase";
import { PenLine, Heart, MessageCircle, ArrowUpRight, Clock, LogIn } from "lucide-react";
import { POST_CATEGORIES } from "@/constants/departments";
import { useAuth } from "@/hooks/useAuth";
import type { Post } from "@/types";

// Reserve the large lead for substantial illustrated articles. Short updates remain readable in the list.
function hasArticlePreview(post: Post) {
  return (
    (post.title?.trim().length || 0) >= 8 &&
    (post.excerpt?.trim().length || 0) >= 60 &&
    /^https:\/\//i.test(post.coverImage || "")
  );
}

const ALL_CATEGORIES = [{ value: "all", label: "All", emoji: "📋" }, ...POST_CATEGORIES];

export default function BlogListingPage() {
  const [activeCategory, setActiveCategory] = useState("all");
  const { user } = useAuth();
  const isLoggedIn = !!user;

  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(firebaseReady);
  const [loadError, setError] = useState(!firebaseReady);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(firebaseReady);
  const [lastDoc, setLastDoc] = useState<import("firebase/firestore").QueryDocumentSnapshot | null>(null);
  const observerTarget = useRef<HTMLDivElement>(null);
  const [followingIds, setFollowingIds] = useState<string[]>([]);

  useEffect(() => {
    if (!user) return;
    const uid = user.uid;
    async function loadFollowing() {
      try {
        const { collection, query, where, getDocs } = await import("firebase/firestore");
        const { db } = await import("@/lib/firebase");
        const q = query(collection(db, "follows"), where("followerId", "==", uid));
        const snap = await getDocs(q);
        setFollowingIds(snap.docs.map((doc) => doc.data().followingId as string));
      } catch (err) {
        console.error("Failed to load following list:", err);
      }
    }
    loadFollowing();
  }, [user]);

  const fetchPosts = useEffectEvent(async (isLoadMore = false) => {
    if (!firebaseReady) return;
    try {
      const { collection, query, orderBy, limit, getDocs, startAfter, where } = await import(
        "firebase/firestore"
      );
      const { db } = await import("@/lib/firebase");

      let q = query(collection(db, "posts"), orderBy("createdAt", "desc"), limit(35));

      if (isLoadMore && lastDoc) {
        q = query(collection(db, "posts"), orderBy("createdAt", "desc"), startAfter(lastDoc), limit(35));
      }

      if (!user) {
        q = query(collection(db, "posts"), where("privacy", "==", "public"));
      }
      const snap = await getDocs(q);
      const rawPosts = snap.docs.map((doc) => ({ id: doc.id, ...doc.data() })) as Post[];

      if (!user || snap.docs.length < 35) setHasMore(false);
      if (snap.docs.length > 0) setLastDoc(snap.docs[snap.docs.length - 1]);

      // Apply ranking and privacy
      const { rankContent } = await import("@/lib/feed");
      const processed = rankContent(rawPosts, user, followingIds);
      const sliced = processed.filter((p) => p.isPublished !== false);
      if (!user) sliced.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));

      if (isLoadMore) {
        setPosts((prev) => {
          const existingIds = new Set(prev.map((p) => p.id));
          return [...prev, ...sliced.filter((p) => !existingIds.has(p.id))];
        });
      } else {
        setPosts(sliced);
      }
    } catch {
      setHasMore(false);
      setError(true);
    } finally {
      setLoading(false);
      setIsLoadingMore(false);
    }
  });

  useEffect(() => {
    const timer = setTimeout(() => void fetchPosts(), 0);
    return () => clearTimeout(timer);
  }, []); // Re-fetch only on mount, client side filter for categories for now

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && hasMore && !loading && !isLoadingMore) {
          setIsLoadingMore(true);
          fetchPosts(true);
        }
      },
      { threshold: 1.0 },
    );
    if (observerTarget.current) observer.observe(observerTarget.current);
    return () => observer.disconnect();
  }, [hasMore, loading, isLoadingMore, lastDoc]);

  const featuredPost =
    activeCategory === "all"
      ? posts.find((post) => post.isFeatured && hasArticlePreview(post)) || posts.find(hasArticlePreview)
      : undefined;
  const filteredPosts = useMemo(() => {
    const list = posts.filter((p) => p.id !== featuredPost?.id);
    if (activeCategory === "all") return list;
    return list.filter((p) => p.category === activeCategory);
  }, [posts, activeCategory, featuredPost]);

  return (
    <div className="browse blog-browse">
      <PageHeading
        art="blog"
        title="Campus blog"
        description="Student stories, academic guides and news from ESUT."
      >
        <Link className="action primary" href={isLoggedIn ? "/blog/write" : "/signup"}>
          {isLoggedIn ? <PenLine size={16} /> : <LogIn size={16} />}
          {isLoggedIn ? "Write a post" : "Join to write"}
        </Link>
      </PageHeading>

      {/* ── Featured Post Hero ──────────────────────────── */}
      {featuredPost && (
        <Link
          href={`/blog/${featuredPost.slug || featuredPost.id}`}
          className="group grid md:grid-cols-2 items-stretch mt-6 rounded-[22px] overflow-hidden border border-[var(--line)] bg-[var(--surface)] transition-transform duration-300 hover:-translate-y-1"
        >
          <div className="relative min-h-[186px] md:min-h-[344px] overflow-hidden bg-[var(--hint)]">
            <img
              src={featuredPost.coverImage}
              alt=""
              className="absolute inset-0 size-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
            />
          </div>
          <div className="p-5 md:p-8 lg:p-10 flex flex-col justify-center min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-4 text-sm">
              <span className="bg-[var(--tint)] text-[var(--violet)] text-xs font-bold px-3 py-1.5 rounded-full">
                {featuredPost.isFeatured ? "Featured" : "Spotlight"}
              </span>
              <span className="font-semibold text-text-secondary">
                {POST_CATEGORIES.find((c) => c.value === featuredPost.category)?.label}
              </span>
              <span className="text-text-muted">· {featuredPost.readingTimeMinutes} min read</span>
            </div>
            <h2 className="font-display text-[clamp(23px,2.6vw,36px)] leading-[1.18] mb-3 break-words group-hover:text-brand-light transition-colors">
              {featuredPost.title}
            </h2>
            <p className="text-[15px] text-text-muted leading-6 mb-6 line-clamp-3 break-words">
              {featuredPost.excerpt}
            </p>
            <div className="flex items-center gap-3">
              <img
                src={
                  featuredPost.authorAvatar ||
                  `https://api.dicebear.com/7.x/avataaars/svg?seed=${featuredPost.authorUsername}`
                }
                alt=""
                className="size-9 rounded-full object-cover"
              />
              <div className="min-w-0">
                <p className="text-sm font-semibold truncate">{featuredPost.authorName}</p>
                <p className="text-xs text-text-muted">
                  {featuredPost.createdAt
                    ?.toDate?.()
                    .toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric" }) || ""}
                </p>
              </div>
              <ArrowUpRight className="ml-auto text-brand-light shrink-0" size={22} />
            </div>
          </div>
        </Link>
      )}

      {/* ── Category Filter Tabs ──────────────────────────── */}
      <div className="switch-row">
        {ALL_CATEGORIES.map((c) => (
          <button
            key={c.value}
            aria-pressed={activeCategory === c.value}
            onClick={() => setActiveCategory(c.value)}
            className={`px-4 py-2 rounded-full text-[13px] font-semibold border flex items-center gap-1.5 transition-all duration-200 ${
              activeCategory === c.value
                ? "bg-brand/[0.14] border-brand/40 text-brand-light"
                : "bg-transparent border-[var(--line)] text-text-muted hover:bg-white/[0.06] hover:text-text-secondary"
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>

      {/* ── Post Grid ──────────────────────────────────────── */}
      <div className="pb-6">
        {filteredPosts.length > 0 ? (
          <div
            className="grid gap-4"
            style={{ gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,320px),1fr))" }}
          >
            {filteredPosts.map((post) => (
              <Link
                key={post.id}
                href={`/blog/${post.slug || post.id}`}
                className="group flex flex-col min-w-0 bg-[var(--surface)] border border-[var(--line)] rounded-2xl overflow-hidden transition-transform duration-200 hover:-translate-y-1"
              >
                {hasArticlePreview(post) && (
                  <img
                    src={post.coverImage}
                    alt=""
                    loading="lazy"
                    className="h-[180px] w-full object-cover"
                  />
                )}
                <div className="p-5 flex-1 flex flex-col gap-2.5">
                  <div className="flex items-center flex-wrap gap-3">
                    <span className="text-xs font-semibold text-brand-light">
                      {POST_CATEGORIES.find((c) => c.value === post.category)?.label}
                    </span>
                    <span className="text-xs text-text-muted flex items-center gap-1">
                      <Clock size={13} /> {post.readingTimeMinutes || 1} min
                    </span>
                    <ArrowUpRight className="ml-auto text-brand-light" size={18} />
                  </div>
                  <h2 className="text-lg leading-snug line-clamp-2 break-words group-hover:text-brand-light transition-colors">
                    {post.title}
                  </h2>
                  <p className="text-sm text-text-muted leading-5 line-clamp-2 mb-2 break-words">
                    {post.excerpt}
                  </p>
                  <div className="flex items-center gap-2 pt-3 mt-auto border-t border-[var(--line)] text-xs text-text-muted">
                    <span className="font-medium truncate">{post.authorName}</span>
                    <span className="ml-auto flex items-center gap-1">
                      <Heart size={13} /> {post.likesCount ?? 0}
                    </span>
                    <span className="flex items-center gap-1">
                      <MessageCircle size={13} /> {post.commentsCount ?? 0}
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        ) : (
          !featuredPost && (
            <div className="empty-state" role="status">
              <p>
                {loading
                  ? "Loading articles…"
                  : loadError
                    ? "Community posts are unavailable right now."
                    : activeCategory === "all"
                      ? "No stories yet. Share your first campus story."
                      : "No posts in this category yet."}
              </p>
              {!loading && (
                <Link href="/library" className="text-action">
                  Browse the library
                </Link>
              )}
            </div>
          )
        )}

        <div ref={observerTarget} className="mt-6 flex items-center justify-center">
          {isLoadingMore && <div className="text-text-muted text-sm">Loading more posts...</div>}
        </div>
      </div>
    </div>
  );
}

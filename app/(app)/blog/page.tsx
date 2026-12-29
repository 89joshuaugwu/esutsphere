"use client";
import { useState, useMemo, useRef, useEffect } from "react";
import Link from "next/link";
import PageHeading from "@/components/layout/PageHeading";
import { firebaseReady } from "@/lib/firebase";
import { PenLine, Heart, MessageCircle, Eye, Clock, LogIn } from "lucide-react";
import { POST_CATEGORIES } from "@/constants/departments";
import { useAuth } from "@/hooks/useAuth";
import type { Post } from "@/types";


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
        setFollowingIds(snap.docs.map(doc => doc.data().followingId as string));
      } catch (err) {
        console.error("Failed to load following list:", err);
      }
    }
    loadFollowing();
  }, [user]);

  const fetchPosts = async (isLoadMore = false) => {
    if (!firebaseReady) return;
    try {
      const { collection, query, orderBy, limit, getDocs, startAfter, where } = await import("firebase/firestore");
      const { db } = await import("@/lib/firebase");
      
      let q = query(collection(db, "posts"), orderBy("createdAt", "desc"), limit(35));
      
      if (isLoadMore && lastDoc) {
        q = query(collection(db, "posts"), orderBy("createdAt", "desc"), startAfter(lastDoc), limit(35));
      }

      if (!user) {
        q = query(collection(db,"posts"),where("privacy","==","public"));
      }
      const snap = await getDocs(q);
      const rawPosts = snap.docs.map(doc => ({ id: doc.id, ...doc.data() })) as Post[];
      
      if (!user || snap.docs.length < 35) setHasMore(false);
      if (snap.docs.length > 0) setLastDoc(snap.docs[snap.docs.length - 1]);

      // Apply ranking and privacy
      const { rankContent } = await import("@/lib/feed");
      const processed = rankContent(rawPosts, user, followingIds);
      const sliced = processed.filter(p => p.isPublished !== false);
      if (!user) sliced.sort((a,b)=>(b.createdAt?.seconds||0)-(a.createdAt?.seconds||0));

      if (isLoadMore) {
        setPosts(prev => {
          const existingIds = new Set(prev.map(p => p.id));
          return [...prev, ...sliced.filter(p => !existingIds.has(p.id))];
        });
      } else {
        setPosts(sliced);
      }
    } catch {
      setHasMore(false); setError(true);
    } finally {
      setLoading(false);
      setIsLoadingMore(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(fetchPosts, 0);
    return () => clearTimeout(timer);
  }, []); // Re-fetch only on mount, client side filter for categories for now

  useEffect(() => {
    const observer = new IntersectionObserver(
      entries => {
        if (entries[0].isIntersecting && hasMore && !loading && !isLoadingMore) {
          setIsLoadingMore(true);
          fetchPosts(true);
        }
      },
      { threshold: 1.0 }
    );
    if (observerTarget.current) observer.observe(observerTarget.current);
    return () => observer.disconnect();
  }, [hasMore, loading, isLoadingMore, lastDoc]);

  const featuredPost = activeCategory === "all" ? posts.find(p=>p.isFeatured) || posts[0] : undefined;
  const filteredPosts = useMemo(() => {
    const list = posts.filter(p => p.id !== featuredPost?.id);
    if (activeCategory === "all") return list;
    return list.filter(p => p.category === activeCategory);
  }, [posts, activeCategory, featuredPost]);

  return (
    <div className="browse blog-browse">
      <PageHeading art="blog" title="Campus blog" description="Student stories, academic guides and news from ESUT.">
        <Link className="action primary" href={isLoggedIn ? "/blog/write" : "/signup"}>
          {isLoggedIn ? <PenLine size={16}/> : <LogIn size={16}/>}{isLoggedIn ? "Write a post" : "Join to write"}
        </Link>
      </PageHeading>

      {/* ── Featured Post Hero ──────────────────────────── */}
      {featuredPost && (
        <Link
          href={`/blog/${featuredPost.slug}`}
          className="featured-article group block mt-6 rounded-[20px] overflow-hidden relative min-h-[320px] md:min-h-[380px] transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_24px_64px_rgba(0,0,0,0.6)]"
        >
          {featuredPost.coverImage && <img
            src={featuredPost.coverImage}
            alt={featuredPost.title}
            className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
          />}
          <div className="absolute inset-0 bg-[linear-gradient(to_top,rgba(8,8,16,0.97)_0%,rgba(8,8,16,0.7)_40%,rgba(8,8,16,0.1)_100%)]" />
          <div className="absolute bottom-0 left-0 right-0 p-6 md:p-8 z-10">
            <div className="flex items-center gap-2.5 mb-3.5">
              <span className="bg-[linear-gradient(135deg,#5B52F2,#7168F5)] text-white text-[11px] font-bold uppercase tracking-[0.5px] px-2.5 py-1 rounded-full">
                Featured
              </span>
              <span className="text-[13px] font-semibold text-text-secondary">
                {POST_CATEGORIES.find(c => c.value === featuredPost.category)?.label}
              </span>
              <span className="text-text-disabled">·</span>
              <span className="text-xs text-text-muted">{featuredPost.readingTimeMinutes} min read</span>
            </div>
            <h2 className="font-display text-[clamp(22px,2.8vw,34px)] text-text-primary leading-[1.2] mb-3">
              {featuredPost.title}
            </h2>
            <p className="text-[15px] text-text-secondary leading-6 max-w-[600px] mb-5 line-clamp-2">
              {featuredPost.excerpt}
            </p>
            <div className="flex items-center gap-2.5">
              <img
                src={featuredPost.authorAvatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${featuredPost.authorUsername}`}
                alt={featuredPost.authorName}
                className="w-[34px] h-[34px] rounded-full border-2 border-white/15 object-cover"
              />
              <div>
                <p className="text-[13px] font-semibold text-text-primary">{featuredPost.authorName}</p>
                <p className="text-xs text-text-muted">{featuredPost.createdAt?.toDate?.().toLocaleDateString("en-NG") || ""}</p>
              </div>
            </div>
          </div>
        </Link>
      )}

      {/* ── Category Filter Tabs ──────────────────────────── */}
      <div className="switch-row">
        {ALL_CATEGORIES.map(c => (
          <button
            key={c.value}
            aria-pressed={activeCategory === c.value} onClick={() => setActiveCategory(c.value)}
            className={`px-4 py-2 rounded-full text-[13px] font-semibold border flex items-center gap-1.5 transition-all duration-200 ${
              activeCategory === c.value
                ? "bg-brand/[0.14] border-brand/40 text-brand-light"
                : "bg-transparent border-white/[0.08] text-text-muted hover:bg-white/[0.06] hover:text-text-secondary"
            }`}
          >

            {c.label}
          </button>
        ))}
      </div>

      {/* ── Post Grid ──────────────────────────────────────── */}
      <div className="pb-6">
        {filteredPosts.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {filteredPosts.map((post, i) => (
              <Link
                key={post.id}
                href={`/blog/${post.slug}`}
                className="group bg-[rgba(22,22,42,0.6)] border border-white/[0.08] rounded-2xl overflow-hidden transition-all duration-[220ms] hover:border-white/[0.14] hover:-translate-y-[3px] hover:shadow-[0_12px_40px_rgba(0,0,0,0.4)] flex flex-col"
                style={{ animation: `card-enter 0.4s cubic-bezier(0.16,1,0.3,1) ${i * 60}ms both` }}
              >
                {/* Cover */}
                <div className="h-[180px] overflow-hidden">
                  {post.coverImage ? (
                    <img
                      src={post.coverImage}
                      alt={post.title}
                      className="w-full h-full object-cover transition-transform duration-400 group-hover:scale-[1.04]"
                    />
                  ) : (
                    <div className="h-full bg-[linear-gradient(135deg,rgba(91,82,242,0.15),rgba(15,153,150,0.08))] flex items-center justify-center text-5xl opacity-60">
                      📝
                    </div>
                  )}
                </div>
                {/* Content */}
                <div className="p-[18px] flex-1 flex flex-col gap-2.5">
                  <div className="flex items-center gap-2">
                    <span className={`text-[11px] font-bold uppercase tracking-[0.4px] px-2 py-[3px] rounded-full border bg-white/10 text-text-muted border-white/10`}>
                      {POST_CATEGORIES.find(c => c.value === post.category)?.label}
                    </span>
                    <span className="text-xs text-text-disabled flex items-center gap-1">
                      <Clock className="w-3 h-3" /> {post.readingTimeMinutes} min
                    </span>
                  </div>
                  <h3 className="font-display text-lg text-text-primary leading-[1.3] line-clamp-2 group-hover:text-brand-light transition-colors">
                    {post.title}
                  </h3>
                  <p className="text-[13px] text-text-muted leading-5 line-clamp-2 flex-1">
                    {post.excerpt}
                  </p>
                  {/* Footer */}
                  <div className="flex items-center justify-between pt-3 border-t border-white/[0.06] mt-auto">
                    <div className="flex items-center gap-[7px]">
                      <img
                        src={post.authorAvatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${post.authorUsername}`}
                        alt={post.authorName}
                        className="w-6 h-6 rounded-full object-cover"
                      />
                      <span className="text-xs font-medium text-text-muted">{post.authorName}</span>
                    </div>
                    <div className="flex items-center gap-2 text-xs text-text-disabled">
                      <span className="flex items-center gap-1"><Heart className="w-3 h-3" /> {post.likesCount}</span>
                      <span className="flex items-center gap-1"><MessageCircle className="w-3 h-3" /> {post.commentsCount}</span>
                    </div>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        ) : !featuredPost && (
          <div className="empty-state" role="status">
            <p>{loading ? "Loading articles…" : loadError ? "Community posts are unavailable right now." : activeCategory === "all" ? "No stories yet. Share your first campus story." : "No posts in this category yet."}</p>
            {!loading && <Link href="/library" className="text-action">Browse the library</Link>}
          </div>
        )}

        <div ref={observerTarget} className="mt-6 flex items-center justify-center">
          {isLoadingMore && <div className="text-text-muted text-sm">Loading more posts...</div>}
        </div>
      </div>
    </div>
  );
}

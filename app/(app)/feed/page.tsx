"use client";
import { Person, SectionHead, Empty } from "@/components/ui/Workspace";
import { type MemberSuggestion, suggestMembers, accountFetch } from "@/lib/api-client";

import { useState, useEffect, useRef, useEffectEvent } from "react";
import FeedPost from "@/components/feed/FeedPost";
import FeedComposer from "@/components/feed/FeedComposer";
import { PenSquare, Sparkles, Users, Building2, TrendingUp, UserPlus, BookOpen } from "lucide-react";
import Link from "next/link";
import { useAuth } from "@/hooks/useAuth";
import { isContentVisible } from "@/lib/privacy";
import type { FeedPostData } from "@/types";
import { db } from "@/lib/firebase";
import { toggleFollow } from "@/lib/firestore";
import toast from "react-hot-toast";

type FeedTab = "for-you" | "following" | "department";

export default function FeedPage() {
  const [activeTab, setActiveTab] = useState<FeedTab>("for-you");
  const [posts, setPosts] = useState<FeedPostData[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [lastDoc, setLastDoc] = useState<import("firebase/firestore").QueryDocumentSnapshot | null>(null);
  const [showComposer, setShowComposer] = useState(false);
  const { user } = useAuth();
  const observerTarget = useRef<HTMLDivElement>(null);
  const [followingIds, setFollowingIds] = useState<string[]>([]);

  useEffect(() => {
    if (!user) return;
    const uid = user.uid;
    async function loadFollowing() {
      try {
        const { collection, query, where, getDocs } = await import("firebase/firestore");
        const q = query(collection(db, "follows"), where("followerId", "==", uid));
        const snap = await getDocs(q);
        setFollowingIds(snap.docs.map((doc) => doc.data().followingId as string));
      } catch (err) {
        console.error("Failed to load following list:", err);
      }
    }
    loadFollowing();
  }, [user]);

  const [failed, setFailed] = useState(false);
  const [tag, setTag] = useState("");
  const [target, setTarget] = useState<FeedPostData | null>(null);
  const request = useRef(0);
  useEffect(() => {
    let active = true;
    async function locate() {
      const id = location.hash.slice(6);
      if (!location.hash.startsWith("#post-") || !id || id.includes("/")) {
        setTarget(null);
        return;
      }
      const { getDoc, doc } = await import("firebase/firestore");
      try {
        const result = await getDoc(doc(db, "feed", id));
        const entry = { ...result.data(), id } as FeedPostData;
        if (!active) return;
        if (result.exists() && isContentVisible(entry, user)) {
          setTarget(entry);
          requestAnimationFrame(() =>
            document.getElementById("post-" + id)?.scrollIntoView({ block: "start" }),
          );
        } else {
          setTarget(null);
          toast.error("This post is unavailable.");
        }
      } catch {
        if (active) toast.error("Couldn’t open this post.");
      }
    }
    void locate();
    window.addEventListener("hashchange", locate);
    return () => {
      active = false;
      window.removeEventListener("hashchange", locate);
    };
  }, [user]);
  const fetchPosts = async (isLoadMore = false) => {
    const token = ++request.current;
    setFailed(false);
    try {
      const { collection, query, orderBy, limit, getDocs, startAfter } = await import("firebase/firestore");
      // Fetch slightly more items per batch to allow for filtering
      let q = query(collection(db, "feed"), orderBy("createdAt", "desc"), limit(30));

      if (isLoadMore && lastDoc) {
        q = query(collection(db, "feed"), orderBy("createdAt", "desc"), startAfter(lastDoc), limit(30));
      }

      const snap = await getDocs(q);
      const rawPosts = snap.docs.map((doc) => ({ id: doc.id, ...doc.data() })) as FeedPostData[];

      if (token !== request.current) return;
      setHasMore(snap.docs.length === 30);
      if (snap.docs.length > 0) setLastDoc(snap.docs[snap.docs.length - 1]);

      // 1. Enforce privacy controls & Apply Ranking
      const { rankContent } = await import("@/lib/feed");
      let processed = rankContent(rawPosts, user, followingIds);

      // 2. Tab-specific filtering
      if (activeTab === "following") {
        processed = processed.filter((post) => followingIds.includes(post.authorId));
      } else if (activeTab === "department" && user?.department) {
        processed = processed.filter(
          (post) =>
            post.authorId === user.uid ||
            post.allowedDepartments?.includes(user.department) ||
            (!post.privacy &&
              (post.category === "academic" ||
                post.content.toLowerCase().includes(user.department.toLowerCase()))),
        );
      }

      const sliced = processed;
      if (token !== request.current) return;

      if (isLoadMore) {
        setPosts((prev) => {
          const ids = new Set(prev.map((p) => p.id));
          return [...prev, ...sliced.filter((p) => !ids.has(p.id))];
        });
      } else {
        setPosts(sliced);
      }
    } catch (err) {
      if (token === request.current) {
        setHasMore(false);
        setFailed(true);
      }
      console.error("Error fetching posts:", err);
    } finally {
      if (token === request.current) {
        setIsLoading(false);
        setIsLoadingMore(false);
      }
    }
  };

  const changeTab = (tab: FeedTab) => {
    if (tab === activeTab) return;
    setActiveTab(tab);
    setTag("");
    setTarget(null);
    setPosts([]);
    setLastDoc(null);
    setHasMore(true);
    setIsLoading(true);
  };
  const load = useEffectEvent(fetchPosts);
  useEffect(() => {
    const timer = setTimeout(() => load(), 0);
    return () => clearTimeout(timer);
  }, [activeTab, followingIds]);

  const [topDocs, setTopDocs] = useState<import("@/types").Document[]>([]);
  const [suggestedUsers, setSuggestedUsers] = useState<MemberSuggestion[]>([]);
  const [trendingTags, setTrendingTags] = useState<{ tag: string; count: number }[]>([]);

  useEffect(() => {
    async function loadSidebarData() {
      try {
        const { collection, query, orderBy, limit, getDocs } = await import("firebase/firestore");

        // Fetch top documents
        const docsQuery = query(collection(db, "documents"), orderBy("downloadCount", "desc"), limit(3));
        const docsSnap = await getDocs(docsQuery);
        setTopDocs(
          docsSnap.docs
            .filter((d) => d.get("isApproved") !== false && isContentVisible(d.data(), user))
            .map((d) => ({ ...d.data(), id: d.id }) as import("@/types").Document),
        );

        const users = (await suggestMembers("")).filter((u) => u.id !== user?.uid).slice(0, 3);
        setSuggestedUsers(users);

        // Fetch trending tags (from recent posts)
        const recentPostsQuery = query(collection(db, "feed"), orderBy("createdAt", "desc"), limit(50));
        const recentPostsSnap = await getDocs(recentPostsQuery);
        const tagCounts: Record<string, number> = {};
        recentPostsSnap.forEach((doc) => {
          if (!isContentVisible(doc.data(), user)) return;
          const tags = doc.data().tags || [];
          tags.forEach((t: string) => {
            tagCounts[t] = (tagCounts[t] || 0) + 1;
          });
        });
        const sortedTags = Object.entries(tagCounts)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 5)
          .map(([tag, count]) => ({ tag, count }));
        setTrendingTags(sortedTags);
      } catch (err) {
        console.error("Failed to load sidebar data", err);
      }
    }
    if (user) loadSidebarData();
  }, [user]);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && hasMore && !isLoading && !isLoadingMore) {
          setIsLoadingMore(true);
          load(true);
        }
      },
      { threshold: 1.0 },
    );
    if (observerTarget.current) observer.observe(observerTarget.current);
    return () => observer.disconnect();
  }, [hasMore, isLoading, isLoadingMore, lastDoc]);

  const handleCreatePost = async (postData: {
    title?: string;
    content: string;
    category: string;
    tags: string[];
    imageUrl?: string;
    privacy: string;
    allowedDepartments: string[];
    allowedLevels: string[];
  }) => {
    if (!user || user.approvalStatus !== "approved") throw new Error("Approval pending");
    try {
      const { collection, addDoc, Timestamp } = await import("firebase/firestore");
      const newDocRef = await addDoc(collection(db, "feed"), {
        authorId: user.uid,
        authorName: user.displayName,
        authorUsername: user.username,
        authorAvatar: user.profilePicture,
        title: postData.title || "",
        content: postData.content,
        excerpt: postData.content.substring(0, 150) + (postData.content.length > 150 ? "..." : ""),
        coverImage: postData.imageUrl || "",
        tags: postData.tags,
        category: postData.category,
        likesCount: 0,
        commentsCount: 0,
        viewCount: 0,
        bookmarksCount: 0,
        privacy: postData.privacy,
        allowedDepartments: postData.allowedDepartments,
        allowedLevels: postData.allowedLevels,
        createdAt: Timestamp.now(),
        publishedAt: Timestamp.now(),
      });
      // Check mentions in the content
      if (postData.content) {
        const hasAll = postData.content.includes("@all\u200b") || postData.content.includes("@All\u200b");
        const hasClass =
          postData.content.includes("@class\u200b") || postData.content.includes("@Class\u200b");
        const mentionRegex = /@([a-zA-Z0-9_]+)/g;
        const matches = [...postData.content.matchAll(mentionRegex)];
        const usernames = [...new Set(matches.map((match) => match[1]))];
        const specificUsernames = usernames.filter(
          (u) => u.toLowerCase() !== "all" && u.toLowerCase() !== "class",
        );

        if (specificUsernames.length > 0 || hasAll || hasClass) {
          const { resolveMentionRecipients } = await import("@/lib/firestore");
          const recipientIds = await resolveMentionRecipients(user.uid, specificUsernames, hasAll, hasClass);
          if (recipientIds.length > 0) {
            accountFetch("/api/notifications/send", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                type: "mention",
                recipientId: recipientIds,
                senderId: user.uid,
                senderName: user.displayName || user.username || "Someone",
                senderAvatar: user.profilePicture || "",
                targetId: newDocRef.id,
                targetType: "post",
                message: "mentioned you in a post.",
                data: {
                  senderUsername: user.username || "",
                },
              }),
            }).catch((err) => console.error("Error triggering mention notification:", err));
          }
        }
      }

      // Optionally re-fetch or insert at the top
      await fetchPosts();
    } catch (err: unknown) {
      console.error("Error creating post:", err);
      toast.error("Failed to post: " + (err instanceof Error ? err.message : "Please try again."));
      throw err;
    }
  };

  const handleFollowToggle = async (targetUserId: string) => {
    if (!user) {
      toast.error("Please login to follow users");
      return;
    }
    try {
      const isFollowing = await toggleFollow(user.uid, targetUserId);
      if (isFollowing) {
        setFollowingIds((prev) => [...prev, targetUserId]);
        toast.success("Followed successfully!");
      } else {
        setFollowingIds((prev) => prev.filter((id) => id !== targetUserId));
        toast.success("Unfollowed successfully!");
      }
    } catch (err) {
      console.error(err);
      toast.error("Failed to update follow status");
    }
  };

  const tabs: { id: FeedTab; label: string; icon: React.ElementType }[] = [
    { id: "for-you", label: "For you", icon: Sparkles },
    { id: "following", label: "Following", icon: Users },
    { id: "department", label: "Department", icon: Building2 },
  ];

  const ready = user?.approvalStatus === "approved";
  const entries = target ? [target, ...posts.filter((p) => p.id !== target.id)] : posts;
  const visible = tag ? entries.filter((p) => p.tags?.includes(tag)) : entries;
  function removed(id: string) {
    setPosts((list) => list.filter((p) => p.id !== id));
    if (target?.id === id) setTarget(null);
  }
  return (
    <div className="feed-grid">
      <section>
        <SectionHead title="Campus feed" description={user?.department || "Updates from your campus"} />
        <button className="ws-box compose-entry" disabled={!ready} onClick={() => setShowComposer(true)}>
          <Person name={user?.displayName || "Student"} src={user?.profilePicture} size={42} />
          <span>{ready ? "What’s happening on campus?" : "Posting opens after approval"}</span>
          <strong className="ws-btn">
            <PenSquare size={17} />
            <span>New post</span>
          </strong>
        </button>
        <div className="ws-tabs">
          {tabs.map((tab) => (
            <button key={tab.id} aria-pressed={activeTab === tab.id} onClick={() => changeTab(tab.id)}>
              <tab.icon />
              {tab.label}
            </button>
          ))}
        </div>
        {tag && (
          <button className="ws-btn soft mb-4" onClick={() => setTag("")}>
            Clear #{tag} ×
          </button>
        )}
        {isLoading ? (
          <div className="ws-empty" role="status">
            Loading campus posts…
          </div>
        ) : failed ? (
          <Empty icon={Building2} title="Couldn’t load your feed" hint="Check your connection and try again.">
            <button className="ws-btn" onClick={() => fetchPosts()}>
              Try again
            </button>
          </Empty>
        ) : !visible.length ? (
          <Empty
            icon={Users}
            title={
              tag
                ? "No matching posts yet"
                : activeTab === "following"
                  ? "No posts from people you follow"
                  : "No updates here yet"
            }
            hint={
              activeTab === "following"
                ? "Follow classmates to see their updates here."
                : "Try another feed or check back later."
            }
          >
            <Link href="/explore" className="ws-btn soft">
              Explore campus
            </Link>
          </Empty>
        ) : (
          visible.map((post) => <FeedPost key={post.id} post={post} onDelete={removed} />)
        )}
        <div ref={observerTarget} className="text-center text-text-muted py-5 text-sm" role="status">
          {isLoadingMore
            ? "Loading more posts…"
            : !hasMore && visible.length > 0
              ? "You’re up to date."
              : null}
        </div>
      </section>
      <aside className="feed-aside">
        <Link className="feed-promo" href="/blog/write">
          <div>
            <strong>Write for campus</strong>
            <p>Share a story or study tip</p>
          </div>
          <img src="/images/blog.webp" width={74} height={74} alt="" />
        </Link>
        {!!trendingTags.length && (
          <section className="ws-box">
            <h2>
              <TrendingUp />
              Popular tags
            </h2>
            {trendingTags.map(({ tag: t, count }) => (
              <button
                className="tag-action"
                key={t}
                aria-pressed={tag === t}
                onClick={() => {
                  setTag(tag === t ? "" : t);
                  window.scrollTo(0, 0);
                }}
              >
                #{t}
                <small>
                  {count} {count === 1 ? "post" : "posts"}
                </small>
              </button>
            ))}
          </section>
        )}
        {!!suggestedUsers.length && (
          <section className="ws-box">
            <h2>
              <UserPlus />
              Suggested people
            </h2>
            {suggestedUsers.map((u) => (
              <div key={u.id} className="feed-person">
                <Person name={u.displayName} src={u.profilePicture} size={34} />
                <Link href={"/profile/" + u.username}>
                  <strong>{u.displayName}</strong>
                  <small>{u.department}</small>
                </Link>
                <button aria-pressed={followingIds.includes(u.id)} onClick={() => handleFollowToggle(u.id)}>
                  {followingIds.includes(u.id) ? "Following" : "Follow"}
                </button>
              </div>
            ))}
          </section>
        )}
        {!!topDocs.length && (
          <section className="ws-box">
            <h2>
              <BookOpen />
              Popular resources
            </h2>
            {topDocs.map((d) => (
              <Link key={d.id} href={"/library/" + d.id} className="feed-doc">
                <strong>{d.title}</strong>
                <small>
                  {d.downloadCount || 0} {d.downloadCount === 1 ? "download" : "downloads"}
                </small>
              </Link>
            ))}
          </section>
        )}
      </aside>
      {ready && (
        <FeedComposer
          isOpen={showComposer}
          onClose={() => setShowComposer(false)}
          onPost={handleCreatePost}
        />
      )}
    </div>
  );
}

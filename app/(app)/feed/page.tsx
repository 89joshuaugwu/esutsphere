"use client";
import { useState, useEffect, useRef } from "react";
import FeedPost from "@/components/feed/FeedPost";
import FeedComposer from "@/components/feed/FeedComposer";
import { PenSquare, Sparkles, Users, Building2, TrendingUp, UserPlus, BookOpen } from "lucide-react";
import Link from "next/link";
import { useAuth } from "@/hooks/useAuth";
import { Timestamp } from "firebase/firestore";
import type { FeedPostData } from "@/types";
import { db } from "@/lib/firebase";
import { toggleFollow } from "@/lib/firestore";
import toast from "react-hot-toast";

const now = Timestamp.now();

const MOCK_POSTS: FeedPostData[] = [
  {
    id: "p1", authorId: "u1", authorName: "John Doe", authorUsername: "johndoe", authorAvatar: "",
    title: "How to survive CSC 201 Project Defense",
    content: "", excerpt: "I just finished my CSC 201 defense and here are some quick tips. The lecturers usually look out for how well you can explain your code, not just if it runs. Make sure you understand every single function you wrote.",
    tags: ["CSC201", "defense", "tips"], category: "academic",
    likesCount: 142, commentsCount: 24, viewCount: 890, bookmarksCount: 32, createdAt: now, publishedAt: now,
  },
  {
    id: "p2", authorId: "u2", authorName: "Jane Smith", authorUsername: "janesmith", authorAvatar: "",
    title: "Just uploaded MTH 201 Past Questions",
    content: "", excerpt: "Hey guys, I've compiled the past questions for General Mathematics II from 2018 to 2022. It's now available in the library section. Go check it out before the CA next week!",
    tags: ["MTH201", "pastquestions"], category: "academic",
    likesCount: 89, commentsCount: 12, viewCount: 450, bookmarksCount: 18,
    attachedDocId: "doc1", attachedDocTitle: "MTH201 Past Questions 2018-2022", attachedDocType: "past_questions", attachedDocCourseCode: "MTH 201",
    createdAt: now, publishedAt: now,
  },
  {
    id: "p3", authorId: "u3", authorName: "Ada Nwosu", authorUsername: "ada_nwosu", authorAvatar: "",
    title: "", content: "",
    excerpt: "Just finished reading through Dr. Asogwa's compiler construction notes and wow, this man really simplified everything. If you're in 400L CS, go download them from the library ASAP 🔥",
    tags: ["CSC466", "compilers"], category: "campus_news",
    likesCount: 67, commentsCount: 8, viewCount: 210, bookmarksCount: 5, createdAt: now, publishedAt: now,
  },
  {
    id: "p4", authorId: "u4", authorName: "Chukwuemeka", authorUsername: "emeka_tech", authorAvatar: "",
    title: "Best study spots on campus ranked",
    content: "", excerpt: "Okay, I've tried every corner of ESUT and here's my honest ranking of the best places to read. Number 1 is the new Computer Science building - aircon, good lighting, and barely anyone knows about the 3rd floor reading room.",
    tags: ["StudySpots", "ESUTLife"], category: "lifestyle",
    likesCount: 234, commentsCount: 41, viewCount: 1200, bookmarksCount: 78, createdAt: now, publishedAt: now,
  },
];

type FeedTab = "for-you" | "following" | "department";

export default function FeedPage() {
  const [activeTab, setActiveTab] = useState<FeedTab>("for-you");
  const [posts, setPosts] = useState<FeedPostData[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [lastDoc, setLastDoc] = useState<any>(null);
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
        setFollowingIds(snap.docs.map(doc => doc.data().followingId as string));
      } catch (err) {
        console.error("Failed to load following list:", err);
      }
    }
    loadFollowing();
  }, [user]);

  const fetchPosts = async (isLoadMore = false) => {
    try {
      const { collection, query, orderBy, limit, getDocs, startAfter } = await import("firebase/firestore");
      // Fetch slightly more items per batch to allow for filtering
      let q = query(collection(db, "feed"), orderBy("createdAt", "desc"), limit(30));
      
      if (isLoadMore && lastDoc) {
        q = query(collection(db, "feed"), orderBy("createdAt", "desc"), startAfter(lastDoc), limit(30));
      }

      const snap = await getDocs(q);
      const rawPosts = snap.docs.map(doc => ({ id: doc.id, ...doc.data() })) as FeedPostData[];
      
      if (snap.docs.length < 30) setHasMore(false);
      if (snap.docs.length > 0) setLastDoc(snap.docs[snap.docs.length - 1]);

      // 1. Enforce privacy controls & Apply Ranking
      const { rankContent } = await import("@/lib/feed");
      let processed = rankContent(rawPosts, user, followingIds);

      // 2. Tab-specific filtering
      if (activeTab === "following") {
        processed = processed.filter(post => followingIds.includes(post.authorId));
      } else if (activeTab === "department" && user?.department) {
        processed = processed.filter(post => 
          post.authorId === user.uid || 
          post.allowedDepartments?.includes(user.department) || 
          (!post.privacy && (post.category === "academic" || post.content.toLowerCase().includes(user.department.toLowerCase())))
        );
      }

      const sliced = processed.slice(0, 10);

      if (isLoadMore) {
        setPosts(prev => {
          const ids = new Set(prev.map(p => p.id));
          return [...prev, ...sliced.filter(p => !ids.has(p.id))];
        });
      } else {
        setPosts(sliced);
      }
    } catch (err) {
      console.error("Error fetching posts:", err);
    } finally {
      setIsLoading(false);
      setIsLoadingMore(false);
    }
  };

  useEffect(() => {
    setPosts([]);
    setLastDoc(null);
    setHasMore(true);
    setIsLoading(true);
    fetchPosts();
  }, [activeTab]);

  const [topDocs, setTopDocs] = useState<any[]>([]);
  const [suggestedUsers, setSuggestedUsers] = useState<any[]>([]);
  const [trendingTags, setTrendingTags] = useState<{tag: string, count: number}[]>([]);

  useEffect(() => {
    async function loadSidebarData() {
      try {
        const { collection, query, orderBy, limit, getDocs } = await import("firebase/firestore");
        
        // Fetch top documents
        const docsQuery = query(collection(db, "documents"), orderBy("downloadCount", "desc"), limit(3));
        const docsSnap = await getDocs(docsQuery);
        setTopDocs(docsSnap.docs.map(d => ({ id: d.id, ...d.data() })));

        // Fetch suggested users
        const usersQuery = query(collection(db, "users"), limit(5));
        const usersSnap = await getDocs(usersQuery);
        // exclude self
        const users = usersSnap.docs.map(u => ({ id: u.id, ...u.data() })).filter(u => u.id !== user?.uid).slice(0, 3);
        setSuggestedUsers(users);

        // Fetch trending tags (from recent posts)
        const recentPostsQuery = query(collection(db, "feed"), orderBy("createdAt", "desc"), limit(50));
        const recentPostsSnap = await getDocs(recentPostsQuery);
        const tagCounts: Record<string, number> = {};
        recentPostsSnap.forEach(doc => {
          const tags = doc.data().tags || [];
          tags.forEach((t: string) => {
            tagCounts[t] = (tagCounts[t] || 0) + 1;
          });
        });
        const sortedTags = Object.entries(tagCounts)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 5)
          .map(([tag, count]) => ({ tag, count }));
        setTrendingTags(sortedTags.length > 0 ? sortedTags : [
          { tag: "ESUT2025", count: 12 }, { tag: "Exams", count: 8 }, { tag: "CampusLife", count: 5 }
        ]);

      } catch (err) {
        console.error("Failed to load sidebar data", err);
      }
    }
    if (user) loadSidebarData();
  }, [user]);

  useEffect(() => {
    const observer = new IntersectionObserver(
      entries => {
        if (entries[0].isIntersecting && hasMore && !isLoading && !isLoadingMore) {
          setIsLoadingMore(true);
          fetchPosts(true);
        }
      },
      { threshold: 1.0 }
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
    if (!user) return;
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
        const hasClass = postData.content.includes("@class\u200b") || postData.content.includes("@Class\u200b");
        const mentionRegex = /@([a-zA-Z0-9_]+)/g;
        const matches = [...postData.content.matchAll(mentionRegex)];
        const usernames = [...new Set(matches.map(match => match[1]))];
        const specificUsernames = usernames.filter(u => u.toLowerCase() !== "all" && u.toLowerCase() !== "class");
        
        if (specificUsernames.length > 0 || hasAll || hasClass) {
          const { resolveMentionRecipients } = await import("@/lib/firestore");
          const recipientIds = await resolveMentionRecipients(user.uid, specificUsernames, hasAll, hasClass);
          if (recipientIds.length > 0) {
            fetch("/api/notifications/send", {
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
      fetchPosts();
    } catch (err: any) {
      console.error("Error creating post:", err);
      toast.error("Failed to post: " + err.message);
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
        setFollowingIds(prev => [...prev, targetUserId]);
        toast.success("Followed successfully!");
      } else {
        setFollowingIds(prev => prev.filter(id => id !== targetUserId));
        toast.success("Unfollowed successfully!");
      }
    } catch (err) {
      console.error(err);
      toast.error("Failed to update follow status");
    }
  };

  const tabs: { id: FeedTab; label: string; icon: React.ElementType }[] = [
    { id: "for-you", label: "For You", icon: Sparkles },
    { id: "following", label: "Following", icon: Users },
    { id: "department", label: "My Department", icon: Building2 },
  ];

  const avatarUrl = user?.profilePicture || `https://api.dicebear.com/7.x/avataaars/svg?seed=${user?.username || "anon"}`;

  return (
    <>
      <div className="flex gap-0 max-w-[1080px] mx-auto overflow-x-hidden">
        {/* ── Feed Column ───────────────────────────────────── */}
        <div className="flex-1 min-w-0 max-w-[680px] pb-20 md:pb-10">
          {/* Feed Header */}
          <div className="flex items-center justify-between pt-5 md:pt-6 pb-0 gap-3">
            <h1 className="font-display text-[22px] md:text-[28px] text-text-primary leading-none shrink-0">
              Campus Feed
            </h1>
            <button
              onClick={() => setShowComposer(true)}
              className="flex items-center gap-[6px] bg-brand/[0.12] border border-brand/30 text-brand-light text-[12px] md:text-[13px] font-semibold px-3 md:px-4 py-[7px] md:py-2 rounded-full hover:bg-brand/20 transition-all shrink-0"
            >
              <PenSquare className="w-3.5 h-3.5" /> Write Post
            </button>
          </div>

          {/* Tab Bar — scrollable on mobile */}
          <div className="flex gap-0 mt-3 md:mt-4 border-b border-white/[0.07] overflow-x-auto no-scrollbar">
            {tabs.map(tab => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-[6px] md:gap-[7px] px-3 md:px-5 py-2.5 md:py-3 text-[12px] md:text-sm font-semibold border-b-2 -mb-px transition-all whitespace-nowrap shrink-0 ${
                  activeTab === tab.id
                    ? "text-brand-light border-brand"
                    : "text-text-disabled border-transparent hover:text-text-muted"
                }`}
              >
                <tab.icon className="w-3.5 h-3.5 md:w-4 md:h-4" />
                {tab.label}
                {tab.id === "department" && user?.department && (
                  <span className="text-[10px] font-bold px-[7px] py-0.5 rounded-full bg-cyan/[0.12] text-cyan border border-cyan/20">
                    {user.department.slice(0, 3).toUpperCase()}
                  </span>
                )}
              </button>
            ))}
          </div>

          {/* Quick Composer — opens Feed modal, NOT blog */}
          <button
            onClick={() => setShowComposer(true)}
            className="flex gap-3 items-center w-full bg-[rgba(22,22,42,0.6)] border border-white/[0.08] rounded-[14px] p-[12px_14px] md:p-[14px_16px] my-4 hover:border-brand/30 transition-[border-color] cursor-pointer text-left"
          >
            <img src={avatarUrl} alt="" className="w-8 h-8 md:w-9 md:h-9 rounded-full border border-white/10 object-cover shrink-0" />
            <div className="flex-1 min-w-0 bg-white/[0.04] border border-white/[0.08] rounded-full px-[14px] md:px-[18px] py-[8px] md:py-[9px] text-[13px] md:text-sm text-text-disabled">
              What&apos;s on your mind?
            </div>
          </button>

          {/* Posts */}
          <div className="space-y-0">
            {posts.map((post) => (
              <FeedPost key={post.id} post={post} />
            ))}
          </div>

          {/* Load More */}
          <div ref={observerTarget} className="text-center pt-4 pb-2 h-20 flex items-center justify-center">
            {isLoadingMore && <div className="text-text-muted text-sm font-medium">Loading more posts...</div>}
            {!hasMore && posts.length > 0 && <div className="text-text-disabled text-sm">No more posts to load</div>}
          </div>
        </div>

        {/* ── Right Sidebar ─────────────────────────────────── */}
        <div className="hidden lg:flex flex-col gap-4 w-[300px] shrink-0 sticky top-[calc(var(--nav-height)+16px)] max-h-[calc(100vh-80px)] overflow-y-auto pl-7 pt-6">
          {/* Trending Tags Widget */}
          <div className="bg-[rgba(18,18,32,0.7)] border border-white/[0.07] rounded-[14px] p-[18px]">
            <div className="flex items-center justify-between text-[13px] font-bold text-text-primary mb-3.5">
              <span className="flex items-center gap-2"><TrendingUp className="w-4 h-4" /> Trending</span>
              <Link href="/explore" className="text-brand text-xs font-medium hover:text-brand-light transition-colors">See all</Link>
            </div>
            {trendingTags.map((t, i) => (
              <div key={t.tag} className="flex items-center justify-between py-2 border-b border-white/[0.04] last:border-b-0 last:pb-0 cursor-pointer hover:pl-1 transition-all">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-bold text-text-disabled w-4">{i + 1}</span>
                  <span className="text-[13px] font-semibold text-text-secondary">#{t.tag}</span>
                </div>
                <span className="text-[11px] text-text-disabled">{t.count} posts</span>
              </div>
            ))}
          </div>

          {/* Suggested Users Widget */}
          <div className="bg-[rgba(18,18,32,0.7)] border border-white/[0.07] rounded-[14px] p-[18px]">
            <div className="flex items-center justify-between text-[13px] font-bold text-text-primary mb-3.5">
              <span className="flex items-center gap-2"><UserPlus className="w-4 h-4" /> Suggested</span>
            </div>
            {suggestedUsers.map(u => (
              <div key={u.id} className="flex items-center gap-2.5 py-2 border-b border-white/[0.04] last:border-b-0 last:pb-0">
                <img src={u.profilePicture || `https://api.dicebear.com/7.x/avataaars/svg?seed=${u.username}`} alt={u.displayName} className="w-9 h-9 rounded-full object-cover shrink-0" />
                <div className="flex-1 min-w-0">
                  <Link href={`/profile/${u.username}`} className="text-[13px] font-semibold text-text-primary hover:text-brand-light transition-colors truncate block">
                    {u.displayName}
                  </Link>
                  <span className="text-[11px] text-text-disabled truncate block">{u.department || "General"}</span>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    handleFollowToggle(u.id);
                  }}
                  className={`h-7 px-3 rounded-full border text-xs font-semibold transition-all shrink-0 ${
                    followingIds.includes(u.id)
                      ? "bg-white/[0.08] border-white/[0.12] text-text-secondary hover:bg-white/[0.15]"
                      : "bg-brand/[0.12] border-brand/30 text-brand-light hover:bg-brand/[0.22]"
                  }`}
                >
                  {followingIds.includes(u.id) ? "Following" : "Follow"}
                </button>
              </div>
            ))}
          </div>

          {/* Top Documents Widget */}
          <div className="bg-[rgba(18,18,32,0.7)] border border-white/[0.07] rounded-[14px] p-[18px]">
            <div className="flex items-center justify-between text-[13px] font-bold text-text-primary mb-3.5">
              <span className="flex items-center gap-2"><BookOpen className="w-4 h-4" /> Top Documents</span>
              <Link href="/library" className="text-brand text-xs font-medium hover:text-brand-light transition-colors">Browse</Link>
            </div>
            {topDocs.map((d) => (
              <Link href={`/library/${d.id}`} key={d.id} className="flex items-center gap-2.5 py-2 border-b border-white/[0.04] last:border-b-0 last:pb-0 cursor-pointer hover:bg-white/[0.02] rounded transition-all">
                <span className="text-lg">📄</span>
                <div className="flex-1 min-w-0">
                  <p className="text-[13px] font-semibold text-text-primary truncate">{d.title}</p>
                  <p className="text-[11px] text-text-disabled">{d.downloadCount || 0} downloads</p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </div>

      {/* Floating Action Button (FAB) */}
      <button
        onClick={() => setShowComposer(true)}
        className="fixed bottom-[80px] md:bottom-8 right-5 md:right-8 z-[90] w-14 h-14 rounded-full bg-[linear-gradient(135deg,#7C3AED,#A855F7)] text-white shadow-[0_8px_32px_rgba(124,58,237,0.5)] flex items-center justify-center hover:scale-[1.05] active:scale-95 transition-transform group"
        title="Create Post"
      >
        <PenSquare className="w-6 h-6 group-hover:rotate-12 transition-transform" />
      </button>

      {/* Feed Composer Modal */}
      <FeedComposer
        isOpen={showComposer}
        onClose={() => setShowComposer(false)}
        onPost={handleCreatePost}
      />
    </>
  );
}

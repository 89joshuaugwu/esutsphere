"use client";
import { useRouter } from "next/navigation";
import { Sheet, Empty } from "@/components/ui/Workspace";
import { type MemberSuggestion, suggestMembers, accountFetch } from "@/lib/api-client";

import DOMPurify from "dompurify";
import { firebaseReady } from "@/lib/firebase";
import { use, useState, useEffect, useRef } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Clock,
  Eye,
  Heart,
  MessageCircle,
  Bookmark,
  Share2,
  Flame,
  Lightbulb,
  Laugh,
} from "lucide-react";
import { POST_CATEGORIES } from "@/constants/departments";
import { useAuth } from "@/hooks/useAuth";
import { getUserByUsername, type MemberProfile } from "@/lib/firestore";
import toast from "react-hot-toast";
import type { ReactionType } from "@/types";

const CATEGORY_COLORS: Record<string, string> = {
  campus_news: "bg-cyan/[0.12] text-cyan border-cyan/25",
  academic: "bg-brand/[0.12] text-brand-light border-brand/25",
  tech: "bg-success/[0.12] text-success border-success/25",
  career: "bg-gold/[0.12] text-gold border-gold/25",
  opinions: "bg-[rgba(249,115,22,0.12)] text-[#F97316] border-[rgba(249,115,22,0.25)]",
  lifestyle: "bg-[rgba(236,72,153,0.12)] text-[#EC4899] border-[rgba(236,72,153,0.25)]",
};

const REACTION_CONFIG: {
  type: ReactionType;
  emoji: string;
  icon: React.ElementType;
  activeClass: string;
}[] = [
  { type: "like", emoji: "👍", icon: Heart, activeClass: "bg-brand/12 border-brand/30 text-brand-light" },
  { type: "love", emoji: "❤️", icon: Heart, activeClass: "bg-red-500/10 border-red-500/25 text-red-400" },
  {
    type: "fire",
    emoji: "🔥",
    icon: Flame,
    activeClass: "bg-orange-500/10 border-orange-500/25 text-orange-400",
  },
  {
    type: "insightful",
    emoji: "💡",
    icon: Lightbulb,
    activeClass: "bg-yellow-500/10 border-yellow-500/25 text-yellow-400",
  },
  { type: "funny", emoji: "😂", icon: Laugh, activeClass: "bg-cyan/10 border-cyan/25 text-cyan-light" },
];

export default function BlogPostPage({ params }: { params: Promise<{ slug: string }> }) {
  const router = useRouter();
  const { slug } = use(params);
  const { user } = useAuth();

  const [renderedAt] = useState(() => Date.now());
  const [post, setPost] = useState<import("@/types").Post | null>(null);
  const [loading, setLoading] = useState(firebaseReady);
  const [activeReaction, setActiveReaction] = useState<ReactionType | null>(null);
  const [isBookmarked, setIsBookmarked] = useState(false);
  const [authorProfile, setAuthorProfile] = useState<MemberProfile | null>(null);
  const [likesCount, setLikesCount] = useState(0);
  const [commentsCount, setCommentsCount] = useState(0);
  const [permissionDenied, setPermissionDenied] = useState(false);

  const [comments, setComments] = useState<import("@/types").Comment[]>([]);
  const [newComment, setNewComment] = useState("");
  const [isSubmittingComment, setIsSubmittingComment] = useState(false);
  const [replyingTo, setReplyingTo] = useState<{ id: string; name: string; authorId?: string } | null>(null);
  const [showComments, setShowComments] = useState(false);

  useEffect(() => {
    let unsubComments = () => {};

    if (!firebaseReady) return;
    async function loadPost() {
      try {
        const { collection, query, where, getDocs, updateDoc, increment, onSnapshot, doc, getDoc } =
          await import("firebase/firestore");
        const { db } = await import("@/lib/firebase");

        let docSnap = null;
        const q = query(collection(db, "posts"), where("slug", "==", slug));
        const snap = await getDocs(q);

        if (!snap.empty) {
          docSnap = snap.docs[0];
        } else {
          try {
            const directSnap = await getDoc(doc(db, "posts", slug));
            if (directSnap.exists()) {
              docSnap = directSnap;
            }
          } catch {
            // ignore
          }
        }

        if (docSnap) {
          const postData = { id: docSnap.id, ...docSnap.data() } as import("@/types").Post;

          const { isContentVisible } = await import("@/lib/privacy");
          if (
            (postData.isPublished === false && postData.authorId !== user?.uid) ||
            !isContentVisible(postData, user)
          ) {
            setPermissionDenied(true);
            setLoading(false);
            return;
          }

          setPost(postData);
          setLikesCount(postData.likesCount || 0);
          setCommentsCount(postData.commentsCount || 0);

          if (user && postData.authorUsername) {
            try {
              const authorData = await getUserByUsername(postData.authorUsername);
              setAuthorProfile(authorData);
            } catch (error) {
              console.error("Failed to load author profile", error);
            }
          }

          // Increment view count
          try {
            await updateDoc(docSnap.ref, { viewCount: increment(1) });
          } catch {
            // ignore if permission denied
          }

          // Fetch interactions if user is logged in
          if (user) {
            const reactionQ = query(
              collection(db, "reactions"),
              where("targetId", "==", docSnap.id),
              where("userId", "==", user.uid),
            );
            const reactionSnap = await getDocs(reactionQ);
            if (!reactionSnap.empty) {
              setActiveReaction(reactionSnap.docs[0].data().reactionType as ReactionType);
            }

            const bookmarkQ = query(
              collection(db, "bookmarks"),
              where("targetId", "==", docSnap.id),
              where("userId", "==", user.uid),
            );
            const bookmarkSnap = await getDocs(bookmarkQ);
            if (!bookmarkSnap.empty) {
              setIsBookmarked(true);
            }
          }

          // Listen to comments
          const { orderBy } = await import("firebase/firestore");
          const commentsQ = query(
            collection(db, "posts", docSnap.id, "comments"),
            orderBy("createdAt", "desc"),
          );
          unsubComments = onSnapshot(commentsQ, (csnap) => {
            setComments(csnap.docs.map((d) => ({ ...d.data(), id: d.id }) as import("@/types").Comment));
          });
        }
      } catch (err) {
        console.error("Failed to fetch post:", err);
      } finally {
        setLoading(false);
      }
    }
    loadPost();
    return () => unsubComments();
  }, [slug, user]);

  const handleReaction = async (type: ReactionType) => {
    if (!user || !post) {
      toast.error("Please login to react");
      return;
    }

    const { doc, setDoc, deleteDoc, updateDoc, increment, serverTimestamp } = await import(
      "firebase/firestore"
    );
    const { db } = await import("@/lib/firebase");

    const oldReaction = activeReaction;
    const isRemoving = oldReaction === type;
    const newReaction = isRemoving ? null : type;

    setActiveReaction(newReaction);
    if (isRemoving) setLikesCount((prev) => Math.max(0, prev - 1));
    else if (!oldReaction) setLikesCount((prev) => prev + 1);

    try {
      const reactionRef = doc(db, "reactions", `${user.uid}_${post.id}`);
      const postRef = doc(db, "posts", post.id);

      if (isRemoving) {
        await deleteDoc(reactionRef);
        await updateDoc(postRef, { likesCount: increment(-1) });
      } else {
        await setDoc(reactionRef, {
          userId: user.uid,
          targetId: post.id,
          targetType: "post",
          reactionType: type,
          createdAt: serverTimestamp(),
        });
        if (!oldReaction) {
          await updateDoc(postRef, { likesCount: increment(1) });
        }

        // Trigger reaction notification
        if (post.authorId && post.authorId !== user.uid) {
          accountFetch("/api/notifications/send", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              type: "reaction",
              recipientId: post.authorId,
              senderId: user.uid,
              senderName: user.displayName || user.username || "Someone",
              senderAvatar: user.profilePicture || "",
              targetId: post.id,
              targetType: "blog",
              message: `reacted ${type} to your blog post.`,
              data: {
                reactionType: type,
                blogSlug: post.slug || "",
                senderUsername: user.username || "",
              },
            }),
          }).catch((err) => console.error("Error triggering reaction notification:", err));
        }
      }
    } catch (err) {
      console.error("Reaction failed", err);
      setActiveReaction(oldReaction);
      if (isRemoving) setLikesCount((prev) => prev + 1);
      else if (!oldReaction) setLikesCount((prev) => Math.max(0, prev - 1));
      toast.error("Failed to react");
    }
  };

  const handleBookmark = async () => {
    if (!user || !post) {
      toast.error("Please login to bookmark");
      return;
    }

    const { doc, setDoc, deleteDoc, serverTimestamp } = await import("firebase/firestore");
    const { db } = await import("@/lib/firebase");

    const wasBookmarked = isBookmarked;
    setIsBookmarked(!wasBookmarked);

    try {
      const bookmarkRef = doc(db, "bookmarks", `${user.uid}_${post.id}`);
      if (wasBookmarked) {
        await deleteDoc(bookmarkRef);
      } else {
        await setDoc(bookmarkRef, {
          userId: user.uid,
          targetId: post.id,
          targetType: "post",
          createdAt: serverTimestamp(),
        });
      }
    } catch (err) {
      console.error("Bookmark failed", err);
      setIsBookmarked(wasBookmarked);
      toast.error("Failed to bookmark");
    }
  };

  const handleCommentSubmit = async () => {
    if (!user || !post) {
      toast.error("Please login to comment");
      return;
    }
    if (!newComment.trim()) return;

    const commentContent = newComment.trim();
    setIsSubmittingComment(true);
    try {
      const { collection, addDoc, updateDoc, doc, increment, serverTimestamp } = await import(
        "firebase/firestore"
      );
      const { db } = await import("@/lib/firebase");

      const docData: Record<string, unknown> = {
        authorId: user.uid,
        authorName: user.displayName,
        authorUsername: user.username,
        authorAvatar: user.profilePicture || "",
        content: commentContent,
        createdAt: serverTimestamp(),
      };

      if (replyingTo) {
        docData.parentId = replyingTo.id;
      }

      await addDoc(collection(db, "posts", post.id, "comments"), docData);
      await updateDoc(doc(db, "posts", post.id), { commentsCount: increment(1) });
      setCommentsCount((prev) => prev + 1);
      setNewComment("");

      const isReply = !!replyingTo;
      const finalReplyingTo = replyingTo;
      setReplyingTo(null);

      // Trigger comment/reply notification
      const recipientId = isReply ? finalReplyingTo?.authorId || post.authorId : post.authorId;
      if (recipientId && recipientId !== user.uid) {
        accountFetch("/api/notifications/send", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            type: isReply ? "reply" : "comment",
            recipientId,
            senderId: user.uid,
            senderName: user.displayName || user.username || "Someone",
            senderAvatar: user.profilePicture || "",
            targetId: post.id,
            targetType: "blog",
            message: isReply ? "replied to your comment on a blog post." : "commented on your blog post.",
            data: {
              blogSlug: post.slug || "",
              senderUsername: user.username || "",
            },
          }),
        }).catch((err) => console.error("Error triggering blog comment notification:", err));
      }

      // Check mentions in comment content
      const hasAll = commentContent.includes("@all\u200b") || commentContent.includes("@All\u200b");
      const hasClass = commentContent.includes("@class\u200b") || commentContent.includes("@Class\u200b");
      const mentionRegex = /@([a-zA-Z0-9_]+)/g;
      const matches = [...commentContent.matchAll(mentionRegex)];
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
              targetId: post.id,
              targetType: "blog",
              message: "mentioned you in a blog post comment.",
              data: {
                blogSlug: post.slug || "",
                senderUsername: user.username || "",
              },
            }),
          }).catch((err) => console.error("Error triggering blog mention notification:", err));
        }
      }
    } catch (err) {
      console.error("Comment failed", err);
      toast.error("Failed to post comment");
    } finally {
      setIsSubmittingComment(false);
    }
  };

  const handleShare = async (platform?: "whatsapp" | "twitter") => {
    const url = window.location.href;
    const title = post?.title || "AcadeSphere Blog";

    if (platform === "whatsapp") {
      window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(title + " " + url)}`, "_blank");
      return;
    }
    if (platform === "twitter") {
      window.open(
        `https://twitter.com/intent/tweet?url=${encodeURIComponent(url)}&text=${encodeURIComponent(title)}`,
        "_blank",
      );
      return;
    }

    try {
      if (navigator.share) {
        await navigator.share({ title, url });
      } else {
        await navigator.clipboard.writeText(url);
        toast.success("Link copied to clipboard!");
      }
    } catch {
      toast.error("Failed to share link");
    }
  };

  const formatTime = (timestamp: { seconds: number }) => {
    if (!timestamp) return "just now";
    const seconds = timestamp?.seconds;
    if (!seconds) return "just now";
    const diff = Math.floor(renderedAt / 1000 - seconds);
    if (diff < 60) return "just now";
    if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
    if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
    return `${Math.floor(diff / 86400)}d ago`;
  };

  const [showMentions, setShowMentions] = useState(false);
  const [, setMentionQuery] = useState("");
  const [mentionResults, setMentionResults] = useState<(MemberSuggestion & { isSpecial?: boolean })[]>([]);
  const [cursorPos, setCursorPos] = useState(0);
  const commentTextareaRef = useRef<HTMLTextAreaElement>(null);

  const handleTextareaChange = async (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const val = e.target.value;
    setNewComment(val);

    const el = e.target;
    const cursor = el.selectionStart;
    setCursorPos(cursor);
    const textBeforeCursor = val.slice(0, cursor);
    const words = textBeforeCursor.split(/\s/);
    const lastWord = words[words.length - 1];

    if (lastWord.startsWith("@") && lastWord.length >= 1) {
      const qText = lastWord.slice(1).toLowerCase();
      setMentionQuery(qText);
      setShowMentions(true);
      try {
        const fetchedUsers = (await suggestMembers(qText)).slice(0, 5);
        const matches: (MemberSuggestion & { isSpecial?: boolean })[] = [];
        if ("all".startsWith(qText)) {
          matches.push({
            id: "special-all",
            username: "all",
            displayName: "📢 Mention Everyone",
            profilePicture: "https://api.dicebear.com/7.x/identicon/svg?seed=all",
            isSpecial: true,
          });
        }
        if ("class".startsWith(qText)) {
          matches.push({
            id: "special-class",
            username: "class",
            displayName: "👥 Mention Class/Level",
            profilePicture: "https://api.dicebear.com/7.x/identicon/svg?seed=class",
            isSpecial: true,
          });
        }

        setMentionResults([
          ...matches,
          ...fetchedUsers.filter((u) => u.username !== "all" && u.username !== "class"),
        ]);
      } catch (err) {
        console.error(err);
      }
    } else {
      setShowMentions(false);
    }
  };

  const handleMentionSelect = (username: string) => {
    const textBeforeCursor = newComment.slice(0, cursorPos);
    const textAfterCursor = newComment.slice(cursorPos);
    const words = textBeforeCursor.split(/\s/);
    words.pop(); // Remove typed @query
    const newTextBefore = words.join(" ") + (words.length > 0 ? " " : "") + `@${username}\u200b `;
    setNewComment(newTextBefore + textAfterCursor);
    setShowMentions(false);
    setTimeout(() => {
      if (commentTextareaRef.current) {
        commentTextareaRef.current.focus();
        const newCursorPos = newTextBefore.length;
        commentTextareaRef.current.setSelectionRange(newCursorPos, newCursorPos);
      }
    }, 10);
  };

  const renderContentWithMentions = (text: string) => {
    if (!text) return null;
    const parts = text.split(/(@\w+\u200b)/g);
    return parts.map((part, i) => {
      if (part.startsWith("@") && part.endsWith("\u200b")) {
        const username = part.slice(1, -1);
        if (username.toLowerCase() === "all") {
          return (
            <span key={i} className="text-warning font-semibold">
              @all
            </span>
          );
        }
        if (username.toLowerCase() === "class") {
          return (
            <span key={i} className="text-cyan font-semibold">
              @class
            </span>
          );
        }
        return (
          <Link
            onClick={(e) => e.stopPropagation()}
            key={i}
            href={`/profile/${username}`}
            className="text-brand-light hover:underline font-medium"
          >
            {part.slice(0, -1)}
          </Link>
        );
      }
      return <span key={i}>{part}</span>;
    });
  };

  if (loading) return <div className="py-20 text-center text-brand">Loading...</div>;
  if (permissionDenied || !post)
    return (
      <div className="py-8">
        <Empty
          icon={Bookmark}
          title="Article unavailable"
          hint="The author may have changed who can read this article."
        >
          <Link href="/blog" className="ws-btn soft">
            Browse articles
          </Link>
        </Empty>
      </div>
    );

  const catLabel = POST_CATEGORIES.find((c) => c.value === post.category)?.label || post.category;
  const catColor = CATEGORY_COLORS[post.category] || "bg-white/10 text-text-muted border-[var(--line)]";

  return (
    <div className="story-page">
      {/* ── Hero Section ──────────────────────────────────── */}
      <div className="story-column pt-8 pb-0">
        {/* Back link */}
        <Link
          href="/blog"
          className="group inline-flex items-center gap-2 text-[13px] font-medium text-text-muted hover:text-text-primary transition-colors mb-5"
        >
          <ArrowLeft className="w-4 h-4 group-hover:-translate-x-[3px] transition-transform" /> Back to Blog
        </Link>

        {/* Category + read time */}
        <div className="flex items-center gap-2.5 mb-4">
          <span
            className={`text-xs font-bold uppercase tracking-[0.4px] px-2.5 py-1 rounded-full border ${catColor}`}
          >
            {catLabel}
          </span>
          <span className="flex items-center gap-1 text-xs text-text-muted">
            <Clock className="w-3 h-3" /> {post.readingTimeMinutes} min read
          </span>
        </div>

        {/* Title */}
        <h1 className="font-display text-[clamp(28px,4vw,48px)] text-text-primary leading-[1.15] tracking-[-0.5px] mb-5">
          {post.title}
        </h1>

        {/* Author row */}
        <div className="flex flex-wrap items-center gap-3 py-4 border-t border-b border-[var(--line)] mb-7">
          <img
            src={
              post.authorAvatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${post.authorUsername}`
            }
            alt={post.authorName}
            className="w-11 h-11 rounded-full border-2 border-[var(--line)] object-cover"
          />
          <div className="flex-1">
            <Link
              href={`/profile/${post.authorUsername}`}
              className="text-[15px] font-semibold text-text-primary hover:text-brand-light transition-colors"
            >
              {post.authorName}
            </Link>
            <p className="text-xs text-text-muted">{post.authorDept}</p>
          </div>
          <div className="flex flex-wrap items-center gap-3.5">
            <span className="flex items-center gap-1.5 text-[13px] text-text-muted">
              <Eye className="w-3.5 h-3.5" /> {post.viewCount}
            </span>
            <span className="flex items-center gap-1.5 text-[13px] text-text-muted">
              <Heart className="w-3.5 h-3.5" /> {likesCount}
            </span>
            <button
              onClick={() => setShowComments(true)}
              className="flex items-center gap-1.5 text-[13px] text-text-muted hover:text-brand-light transition-colors"
            >
              <MessageCircle className="w-3.5 h-3.5" /> {commentsCount}
            </button>
            {user?.uid === post.authorId && (
              <>
                <Link
                  href={`/blog/write?edit=${post.id}`}
                  className="text-brand-light hover:bg-brand/10 px-2.5 py-1 rounded-md text-xs font-bold uppercase tracking-wide transition-colors border border-brand/30 ml-2"
                >
                  Edit
                </Link>
                <button
                  onClick={async () => {
                    if (window.confirm("Are you sure you want to delete this post?")) {
                      try {
                        const { doc, deleteDoc } = await import("firebase/firestore");
                        const { db } = await import("@/lib/firebase");
                        await deleteDoc(doc(db, "posts", post.id));
                        toast.success("Post deleted");
                        router.replace("/blog");
                      } catch {
                        toast.error("Failed to delete post");
                      }
                    }
                  }}
                  className="text-error hover:bg-error/10 px-2.5 py-1 rounded-md text-xs font-bold uppercase tracking-wide transition-colors border border-error/30 ml-2"
                >
                  Delete
                </button>
              </>
            )}
          </div>
        </div>

        {/* Cover image */}
        {post.coverImage && <img src={post.coverImage} alt="" className="story-cover" />}
      </div>

      {/* ── Article Body + Sidebar ─────────────────────────── */}
      <div className="story-body">
        {/* Article Body */}
        <article
          className="blog-article-body flex-1 min-w-0 pb-12"
          dangerouslySetInnerHTML={{
            __html: DOMPurify.sanitize(post.content || "", {
              ALLOWED_TAGS: [
                "p",
                "h1",
                "h2",
                "h3",
                "h4",
                "li",
                "ul",
                "ol",
                "pre",
                "code",
                "s",
                "blockquote",
                "strong",
                "em",
                "b",
                "i",
                "a",
                "br",
                "hr",
                "u",
                "img",
                "span",
              ],
              ALLOWED_ATTR: ["src", "href", "alt", "title", "start"],
              ALLOW_DATA_ATTR: false,
            }),
          }}
        />

        {/* Sidebar — Desktop only */}
        <aside className="hidden lg:flex flex-col gap-4 w-[260px] shrink-0 sticky top-[80px] max-h-[calc(100vh-96px)] overflow-y-auto">
          {/* Author Card */}
          <div className="bg-bg-surface-1 border border-[var(--line)] rounded-[14px] p-[18px] text-center">
            <img
              src={
                post.authorAvatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${post.authorUsername}`
              }
              alt={post.authorName}
              className="w-14 h-14 rounded-full mx-auto mb-3 border-2 border-brand/40"
            />
            <p className="text-[15px] font-bold text-text-primary mb-1">{post.authorName}</p>
            <p className="text-xs text-text-muted mb-3">{post.authorDept}</p>
            <div
              hidden={!authorProfile}
              className="flex justify-center gap-5 pt-3 border-t border-[var(--line)] mb-3.5"
            >
              <div className="text-center">
                <span className="font-display text-base text-text-primary block">
                  {authorProfile?.postsCount || authorProfile?.feedsCount || 0}
                </span>
                <span className="text-[11px] text-text-disabled">Posts</span>
              </div>
              <div className="text-center">
                <span className="font-display text-base text-text-primary block">
                  {authorProfile?.followersCount || 0}
                </span>
                <span className="text-[11px] text-text-disabled">Followers</span>
              </div>
            </div>
            <Link
              href={`/profile/${post.authorUsername}`}
              className="block w-full text-center text-xs font-semibold text-brand-light border border-brand/40 rounded-lg py-2 hover:bg-brand/[0.12] transition-colors"
            >
              View Profile
            </Link>
          </div>

          {/* Share */}
          <div className="bg-bg-surface-1 border border-[var(--line)] rounded-[14px] p-[18px]">
            <h4 className="text-xs font-bold text-text-disabled uppercase tracking-[0.8px] mb-3">Share</h4>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => handleShare("whatsapp")}
                className="h-9 rounded-lg border border-[var(--line)] bg-white/[0.04] text-xs font-semibold text-text-muted flex items-center justify-center gap-1.5 hover:bg-[rgba(37,211,102,0.12)] hover:text-[#25D366] hover:border-[rgba(37,211,102,0.25)] transition-all"
              >
                WhatsApp
              </button>
              <button
                onClick={() => handleShare("twitter")}
                className="h-9 rounded-lg border border-[var(--line)] bg-white/[0.04] text-xs font-semibold text-text-muted flex items-center justify-center gap-1.5 hover:bg-[rgba(29,155,240,0.12)] hover:text-[#1D9BF0] hover:border-[rgba(29,155,240,0.25)] transition-all"
              >
                Twitter/X
              </button>
              <button
                aria-label="Share article"
                onClick={() => handleShare()}
                className="col-span-2 h-9 rounded-lg border border-[var(--line)] bg-white/[0.04] text-xs font-semibold text-text-muted flex items-center justify-center gap-1.5 hover:bg-brand/[0.12] hover:text-brand-light hover:border-brand/25 transition-all"
              >
                <Share2 className="w-3 h-3" /> Copy Link
              </button>
            </div>
          </div>
        </aside>
      </div>

      {/* ── Reaction Bar ──────────────────────────────────── */}
      <div className="story-column pb-6">
        <div className="bg-bg-surface-1 border border-[var(--line)] rounded-[14px] p-3 md:p-3.5 flex items-center gap-1.5 flex-wrap">
          {REACTION_CONFIG.map(({ type, emoji, activeClass }) => (
            <button
              key={type}
              aria-label={type}
              aria-pressed={activeReaction === type}
              onClick={() => handleReaction(type)}
              className={`flex items-center gap-[4px] sm:gap-[7px] px-2.5 py-1.5 sm:px-3.5 sm:py-2 rounded-full border text-xs sm:text-[13px] font-medium transition-all select-none
                ${
                  activeReaction === type
                    ? activeClass
                    : "bg-white/[0.04] border-[var(--line)] text-text-muted hover:bg-white/[0.08] hover:border-[var(--line)]"
                }
              `}
            >
              <span className="text-base sm:text-[17px]">{emoji}</span>
              <span className="font-semibold min-w-[14px] sm:min-w-[18px]">
                {type === "like" ? likesCount : ""}
              </span>
            </button>
          ))}
          <div className="hidden sm:block w-px h-6 bg-white/[0.08] mx-0.5" />
          <div className="ml-auto flex gap-2 shrink-0">
            <button
              aria-label="Bookmark article"
              aria-pressed={isBookmarked}
              onClick={handleBookmark}
              className={`w-[34px] h-[34px] sm:w-[38px] sm:h-[38px] rounded-[9px] border flex items-center justify-center transition-all
                ${isBookmarked ? "bg-gold/10 border-gold/20 text-gold" : "bg-white/[0.04] border-[var(--line)] text-text-muted hover:bg-white/[0.08] hover:text-text-primary"}
              `}
            >
              <Bookmark className="w-3.5 h-3.5 sm:w-4 sm:h-4" fill={isBookmarked ? "currentColor" : "none"} />
            </button>
            <button
              aria-label="Share article"
              onClick={() => handleShare()}
              className="w-[34px] h-[34px] sm:w-[38px] sm:h-[38px] rounded-[9px] bg-white/[0.04] border border-[var(--line)] text-text-muted flex items-center justify-center hover:bg-white/[0.08] hover:text-text-primary transition-all"
            >
              <Share2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* ── Comment Section Trigger Preview ───────────────── */}
      <div className="story-column pb-16">
        <div className="bg-bg-surface-1 border border-[var(--line)] rounded-2xl p-5 flex flex-col items-center justify-between gap-4 sm:flex-row">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-brand/10 border border-brand/20 flex items-center justify-center text-brand-light">
              <MessageCircle className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-[15px] font-bold text-text-primary">Discussion</h3>
              <p className="text-xs text-text-muted">
                {commentsCount || comments.length}{" "}
                {(commentsCount || comments.length) === 1 ? "response" : "responses"}
              </p>
            </div>
          </div>
          <button
            onClick={() => setShowComments(true)}
            className="w-full sm:w-auto h-10 px-5 bg-brand hover:bg-[#473fd6] text-white text-xs font-semibold rounded-xl flex items-center justify-center gap-2 hover:-translate-y-0.5 active:translate-y-0 transition-all shadow-[0_4px_16px_rgba(91,82,242,0.2)]"
          >
            Join discussion
          </button>
        </div>
      </div>

      {/* ── Comments Modal Section (Identical to Feed Modal) ── */}
      {showComments && (
        <Sheet label="Comments" close={() => setShowComments(false)}>
          <div className="discussion">
            {/* Comments List */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4 no-scrollbar pb-[calc(100px+env(safe-area-inset-bottom))]">
              {comments
                .filter((c) => !c.parentId)
                .map((comment) => (
                  <div key={comment.id} className="flex gap-3">
                    <Link
                      href={`/profile/${comment.authorUsername}`}
                      className="w-8 h-8 rounded-full bg-bg-surface-3 overflow-hidden shrink-0 border border-[var(--line)]"
                    >
                      {comment.authorAvatar ? (
                        <img src={comment.authorAvatar} alt="" className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-[11px] font-bold text-text-muted">
                          {comment.authorName?.[0]?.toUpperCase()}
                        </div>
                      )}
                    </Link>
                    <div className="flex-1">
                      <div className="bg-white/[0.04] border border-[var(--line)] rounded-tr-[14px] rounded-b-[14px] p-3">
                        <div className="flex items-center gap-2 mb-1.5">
                          <Link
                            href={`/profile/${comment.authorUsername}`}
                            className="text-[13px] font-bold text-text-primary hover:text-brand-light transition-colors"
                          >
                            {comment.authorName}
                          </Link>
                          <span className="text-xs text-text-disabled font-medium">
                            {formatTime(comment.createdAt)}
                          </span>
                        </div>
                        <p className="text-[14px] text-text-secondary leading-[1.5] whitespace-pre-wrap">
                          {renderContentWithMentions(comment.content)}
                        </p>
                      </div>
                      <div className="mt-1.5 ml-2">
                        <button
                          onClick={() =>
                            setReplyingTo({
                              id: comment.id,
                              name: comment.authorUsername,
                              authorId: comment.authorId,
                            })
                          }
                          className="text-[12px] font-bold text-text-muted hover:text-text-primary transition-colors"
                        >
                          Reply
                        </button>
                      </div>

                      {/* Nested Replies */}
                      {comments
                        .filter((c) => c.parentId === comment.id)
                        .reverse()
                        .map((reply) => (
                          <div key={reply.id} className="flex gap-2.5 mt-3">
                            <Link
                              href={`/profile/${reply.authorUsername}`}
                              className="w-6 h-6 rounded-full bg-bg-surface-3 overflow-hidden shrink-0 mt-0.5 border border-[var(--line)]"
                            >
                              {reply.authorAvatar ? (
                                <img src={reply.authorAvatar} alt="" className="w-full h-full object-cover" />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center text-[9px] font-bold text-text-muted">
                                  {reply.authorName?.[0]?.toUpperCase()}
                                </div>
                              )}
                            </Link>
                            <div className="flex-1">
                              <div className="bg-white/[0.03] border border-[var(--line)] rounded-tr-[12px] rounded-b-[12px] p-2.5">
                                <div className="flex items-center gap-1.5 mb-1">
                                  <Link
                                    href={`/profile/${reply.authorUsername}`}
                                    className="text-[12px] font-bold text-text-primary hover:text-brand-light transition-colors"
                                  >
                                    {reply.authorName}
                                  </Link>
                                  <span className="text-[11px] text-text-disabled font-medium">
                                    {formatTime(reply.createdAt)}
                                  </span>
                                </div>
                                <p className="text-[13px] text-text-secondary leading-[1.5] whitespace-pre-wrap">
                                  {renderContentWithMentions(reply.content)}
                                </p>
                              </div>
                              <div className="mt-1.5 ml-2">
                                <button
                                  onClick={() =>
                                    setReplyingTo({
                                      id: comment.id,
                                      name: reply.authorUsername,
                                      authorId: reply.authorId,
                                    })
                                  }
                                  className="text-xs font-bold text-text-muted hover:text-text-primary transition-colors"
                                >
                                  Reply
                                </button>
                              </div>
                            </div>
                          </div>
                        ))}
                    </div>
                  </div>
                ))}
              {comments.length === 0 && (
                <div className="flex flex-col items-center justify-center h-full text-center py-10">
                  <div className="w-12 h-12 rounded-full bg-white/[0.02] flex items-center justify-center text-xl mb-3 border border-[var(--line)]">
                    💬
                  </div>
                  <p className="text-text-primary font-semibold text-[15px] mb-1">No comments yet</p>
                  <p className="text-text-disabled text-[13px]">Start the conversation!</p>
                </div>
              )}
            </div>

            {/* Comment Form */}
            <div className="absolute bottom-0 left-0 right-0 p-4 border-t border-[var(--line)] bg-bg-surface-2 shrink-0 pb-[calc(16px+env(safe-area-inset-bottom))]">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleCommentSubmit();
                }}
                className="flex flex-col gap-2"
              >
                {replyingTo && (
                  <div className="flex items-center justify-between bg-brand/10 border border-brand/20 px-3 py-1.5 rounded-lg text-[12px] text-brand-light font-medium w-full max-w-full animate-in fade-in zoom-in duration-200">
                    <span>
                      Replying to <strong className="font-bold">@{replyingTo.name}</strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => setReplyingTo(null)}
                      className="hover:text-white transition-colors"
                    >
                      &times;
                    </button>
                  </div>
                )}
                <div className="flex gap-3">
                  <div className="w-9 h-9 rounded-full bg-bg-surface-3 overflow-hidden shrink-0 border border-[var(--line)]">
                    {user?.profilePicture ? (
                      <img src={user.profilePicture} alt="" className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-[13px] font-bold text-text-muted">
                        {user?.displayName?.[0]?.toUpperCase() || "?"}
                      </div>
                    )}
                  </div>
                  <div className="flex-1 flex items-end gap-2 bg-white/[0.03] border border-[var(--line)] rounded-[14px] p-2 focus-within:border-brand/50 focus-within:bg-brand/[0.02] transition-colors relative">
                    {showMentions && mentionResults.length > 0 && (
                      <div className="absolute bottom-full left-0 mb-2 z-[250] w-[240px] bg-bg-surface-3 border border-white/[0.1] rounded-xl shadow-[0_8px_32px_rgba(0,0,0,0.8)] overflow-hidden max-h-[160px] overflow-y-auto">
                        {mentionResults.map((u) => (
                          <div
                            key={u.id}
                            onClick={() => handleMentionSelect(u.username)}
                            className="flex items-center gap-3 px-3 py-2 cursor-pointer hover:bg-white/[0.04] transition-colors border-b border-[var(--line)] last:border-0"
                          >
                            <img
                              src={
                                u.profilePicture ||
                                `https://api.dicebear.com/7.x/avataaars/svg?seed=${u.username}`
                              }
                              alt=""
                              className="w-7 h-7 rounded-full object-cover shrink-0"
                            />
                            <div className="min-w-0">
                              <p className="text-[12px] font-bold text-text-primary truncate">
                                {u.displayName}
                              </p>
                              <p className="text-[11px] text-text-muted truncate">@{u.username}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                    <textarea
                      ref={commentTextareaRef}
                      value={newComment}
                      onChange={handleTextareaChange}
                      aria-label="Comment"
                      placeholder={replyingTo ? "Write a reply..." : "Write a comment... (use @ to mention)"}
                      className="w-full bg-transparent text-[14px] text-text-primary placeholder:text-text-disabled resize-none max-h-32 min-h-[22px] outline-none pt-0.5"
                      rows={1}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && !e.shiftKey) {
                          e.preventDefault();
                          handleCommentSubmit();
                        }
                      }}
                    />
                    <button
                      type="submit"
                      disabled={!newComment.trim() || isSubmittingComment}
                      className="text-white bg-brand hover:bg-[#473fd6] font-bold text-[13px] px-3.5 py-1.5 rounded-[10px] disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                    >
                      Post
                    </button>
                  </div>
                </div>
              </form>
            </div>
          </div>
        </Sheet>
      )}
    </div>
  );
}

"use client";
import { Sheet, Person } from "@/components/ui/Workspace";
import { type MemberSuggestion, suggestMembers, accountFetch } from "@/lib/api-client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";

import {
  Heart,
  Flame,
  Lightbulb,
  Laugh,
  MessageCircle,
  Share2,
  Bookmark,
  MoreHorizontal,
} from "lucide-react";
import type { FeedPostData, ReactionType } from "@/types";
import { useAuth } from "@/hooks/useAuth";
import { db } from "@/lib/firebase";
import {
  collection,
  query,
  where,
  getDocs,
  doc,
  setDoc,
  deleteDoc,
  updateDoc,
  increment,
  serverTimestamp,
  orderBy,
  onSnapshot,
  addDoc,
} from "firebase/firestore";
import toast from "react-hot-toast";

interface FeedPostProps {
  post: FeedPostData;
  onDelete?: (id: string) => void;
}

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

export default function FeedPost({ post, onDelete }: FeedPostProps) {
  const [renderedAt] = useState(() => Date.now());
  const [activeReaction, setActiveReaction] = useState<ReactionType | null>(null);
  const [isBookmarked, setIsBookmarked] = useState(false);
  const [showFullContent, setShowFullContent] = useState(false);
  const [likesCount, setLikesCount] = useState(post.likesCount || 0);
  const [showComments, setShowComments] = useState(false);
  const [comments, setComments] = useState<import("@/types").Comment[]>([]);
  const [newComment, setNewComment] = useState("");
  const [isSubmittingComment, setIsSubmittingComment] = useState(false);
  const [showOptions, setShowOptions] = useState(false);
  const [replyingTo, setReplyingTo] = useState<{ id: string; name: string; authorId?: string } | null>(null);
  const [showMobileReactions, setShowMobileReactions] = useState(false);
  const [isTouchDevice] = useState(
    () => typeof window !== "undefined" && matchMedia("(pointer: coarse)").matches,
  );

  const { user } = useAuth();

  const [deleted, markDeleted] = useState(false);
  const [report, setReport] = useState(false);
  const [sending, setSending] = useState(false);
  const text = post.content || post.excerpt || "";
  const isTruncatable = text.length > 280;
  const displayContent = isTruncatable ? text.slice(0, 280) + "… " : text;
  const authorAvatar = post.authorId === user?.uid ? user.profilePicture : post.authorAvatar;
  const authorName = post.authorId === user?.uid ? user.displayName : post.authorName;

  // Fetch initial interaction state
  useEffect(() => {
    if (!user) return;
    const fetchInteractions = async () => {
      try {
        // Check reaction
        const reactionQ = query(
          collection(db, "reactions"),
          where("targetId", "==", post.id),
          where("userId", "==", user.uid),
        );
        const reactionSnap = await getDocs(reactionQ);
        if (!reactionSnap.empty) {
          setActiveReaction(reactionSnap.docs[0].data().reactionType as ReactionType);
        }

        // Check bookmark
        const bookmarkQ = query(
          collection(db, "bookmarks"),
          where("targetId", "==", post.id),
          where("userId", "==", user.uid),
        );
        const bookmarkSnap = await getDocs(bookmarkQ);
        if (!bookmarkSnap.empty) {
          setIsBookmarked(true);
        }
      } catch (err) {
        console.error("Failed to load interactions:", err);
      }
    };
    fetchInteractions();
  }, [user, post.id]);

  useEffect(() => {
    if (!showComments) return;
    const commentsQ = query(collection(db, "feed", post.id, "comments"), orderBy("createdAt", "desc"));
    const unsub = onSnapshot(commentsQ, (snap) => {
      setComments(snap.docs.map((d) => ({ ...d.data(), id: d.id }) as import("@/types").Comment));
    });
    return () => unsub();
  }, [showComments, post.id]);

  const handleReaction = async (type: ReactionType) => {
    if (!user) {
      toast.error("Please login to react");
      return;
    }

    const oldReaction = activeReaction;
    const isRemoving = oldReaction === type;
    const newReaction = isRemoving ? null : type;

    // Optimistic UI
    setActiveReaction(newReaction);
    if (isRemoving) {
      setLikesCount((prev) => Math.max(0, prev - 1));
    } else if (!oldReaction) {
      setLikesCount((prev) => prev + 1);
    }

    try {
      const reactionRef = doc(db, "reactions", `${user.uid}_${post.id}`);
      const postRef = doc(db, "feed", post.id);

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
              targetType: "post",
              message: `reacted ${type} to your post.`,
              data: {
                reactionType: type,
                senderUsername: user.username || "",
              },
            }),
          }).catch((err) => console.error("Error triggering reaction notification:", err));
        }
      }
    } catch (err) {
      console.error("Reaction failed", err);
      // Revert optimistic update
      setActiveReaction(oldReaction);
      if (isRemoving) setLikesCount((prev) => prev + 1);
      else if (!oldReaction) setLikesCount((prev) => Math.max(0, prev - 1));
      toast.error("Failed to react");
    }
  };

  const handleBookmark = async () => {
    if (!user) {
      toast.error("Please login to bookmark");
      return;
    }

    const wasBookmarked = isBookmarked;
    setIsBookmarked(!wasBookmarked); // Optimistic

    try {
      const bookmarkRef = doc(db, "bookmarks", `${user.uid}_${post.id}`);
      if (wasBookmarked) {
        await deleteDoc(bookmarkRef);
      } else {
        await setDoc(bookmarkRef, {
          userId: user.uid,
          targetId: post.id,
          targetType: "post",
          source: "feed",
          createdAt: serverTimestamp(),
        });
      }
    } catch (err) {
      console.error("Bookmark failed", err);
      setIsBookmarked(wasBookmarked); // Revert
      toast.error("Failed to bookmark");
    }
  };

  const handleCommentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      toast.error("Please login to comment");
      return;
    }
    if (!newComment.trim()) return;

    const commentText = newComment.trim();
    setIsSubmittingComment(true);
    try {
      const commentData: Record<string, unknown> = {
        authorId: user.uid,
        authorName: user.displayName,
        authorUsername: user.username,
        authorAvatar: user.profilePicture || "",
        content: commentText,
        createdAt: serverTimestamp(),
      };

      if (replyingTo) {
        commentData.parentId = replyingTo.id;
      }

      await addDoc(collection(db, "feed", post.id, "comments"), commentData);
      await updateDoc(doc(db, "feed", post.id), { commentsCount: increment(1) });
      setNewComment("");
      setReplyingTo(null);

      // Trigger comment/reply notification
      const recipientId = replyingTo?.authorId || post.authorId;
      if (recipientId && recipientId !== user.uid) {
        accountFetch("/api/notifications/send", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            type: replyingTo ? "reply" : "comment",
            recipientId,
            senderId: user.uid,
            senderName: user.displayName || user.username || "Someone",
            senderAvatar: user.profilePicture || "",
            targetId: post.id,
            targetType: "post",
            message: replyingTo ? "replied to your comment." : "commented on your post.",
            data: {
              senderUsername: user.username || "",
            },
          }),
        }).catch((err) => console.error("Error triggering comment/reply notification:", err));
      }

      // Check mentions in comment content
      const hasAll = commentText.includes("@all\u200b") || commentText.includes("@All\u200b");
      const hasClass = commentText.includes("@class\u200b") || commentText.includes("@Class\u200b");
      const mentionRegex = /@([a-zA-Z0-9_]+)/g;
      const matches = [...commentText.matchAll(mentionRegex)];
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
              targetType: "post",
              message: "mentioned you in a comment.",
              data: {
                senderUsername: user.username || "",
              },
            }),
          }).catch((err) => console.error("Error triggering comment mention notification:", err));
        }
      }
    } catch (err) {
      console.error("Comment failed", err);
      toast.error("Failed to post comment");
    } finally {
      setIsSubmittingComment(false);
    }
  };

  const handleShare = () => {
    const url = `${window.location.origin}/feed#post-${post.id}`;
    if (navigator.share) {
      navigator
        .share({
          title: post.title || `Post by ${post.authorName}`,
          url: url,
        })
        .catch(console.error);
    } else {
      navigator.clipboard
        .writeText(url)
        .then(() => toast.success("Post link copied."))
        .catch(() => toast.error("Your browser blocked copying."));
    }
  };

  const handleDelete = async () => {
    if (!confirm("Are you sure you want to delete this post?")) return;
    try {
      await deleteDoc(doc(db, "feed", post.id));
      markDeleted(true);
      onDelete?.(post.id);
      toast.success("Post deleted.");
      setShowOptions(false);
    } catch (error) {
      console.error(error);
      toast.error("Failed to delete post");
    }
  };

  async function sendReport(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!user || sending) return;
    const data = new FormData(e.currentTarget);
    setSending(true);
    try {
      await addDoc(collection(db, "reports"), {
        reporterId: user.uid,
        targetId: post.id,
        targetType: "feed",
        reason: data.get("reason"),
        details: String(data.get("details") || "")
          .trim()
          .slice(0, 500),
        status: "pending",
        createdAt: serverTimestamp(),
      });
      setReport(false);
      toast.success("Report sent for review.");
    } catch {
      toast.error("Couldn’t send your report. Try again.");
    } finally {
      setSending(false);
    }
  }

  const formatTime = (timestamp: FeedPostData["createdAt"]) => {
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

  if (deleted) return null;
  return (
    <article className="ws-box feed-post" id={"post-" + post.id}>
      {report && (
        <Sheet compact label="Report post" close={() => setReport(false)}>
          <form onSubmit={sendReport} className="space-y-5">
            <label className="ws-field">
              Reason
              <select name="reason" required defaultValue="">
                <option value="" disabled>
                  Choose a reason
                </option>
                <option value="spam">Spam</option>
                <option value="wrong_info">Incorrect information</option>
                <option value="inappropriate">Inappropriate content</option>
                <option value="copyright">Copyright</option>
                <option value="other">Other</option>
              </select>
            </label>
            <label className="ws-field">
              Details (optional)
              <textarea rows={3} maxLength={500} name="details" />
            </label>
            <button className="ws-btn" disabled={sending}>
              {sending ? "Sending…" : "Send report"}
            </button>
          </form>
        </Sheet>
      )}
      {/* Post Header */}
      <div className="flex items-start justify-between mb-3">
        <Link href={`/profile/${post.authorUsername}`} className="flex min-w-0 items-center gap-3">
          <Person name={authorName || post.authorUsername} src={authorAvatar} size={41} />
          <div className="flex flex-col min-w-0">
            <strong className="truncate">{authorName}</strong>
            <span className="text-xs text-text-disabled">
              <span className="text-text-muted font-medium">@{post.authorUsername}</span>
              {" · "}
              {formatTime(post.createdAt)}
            </span>
          </div>
        </Link>
        <div className="relative">
          <button
            aria-label="Post options"
            aria-expanded={showOptions}
            onClick={() => setShowOptions(!showOptions)}
            className="w-8 h-8 rounded-[7px] flex items-center justify-center text-text-disabled hover:bg-white/[0.06] hover:text-text-muted transition-all"
          >
            <MoreHorizontal className="w-4 h-4" />
          </button>
          {showOptions && (
            <div className="absolute right-0 mt-1 w-32 bg-bg-surface-2 border border-[var(--line)] rounded-xl shadow-2xl z-50 overflow-hidden">
              {user?.uid === post.authorId || user?.role === "super_admin" ? (
                <button
                  onClick={handleDelete}
                  className="w-full px-4 py-2.5 text-left text-xs font-semibold text-red-400 hover:bg-red-500/10 transition-colors"
                >
                  Delete
                </button>
              ) : (
                <button
                  onClick={() => {
                    setShowOptions(false);
                    setReport(true);
                  }}
                  className="w-full px-4 py-2.5 text-left text-xs font-semibold text-text-muted hover:bg-white/5 hover:text-text-primary transition-colors"
                >
                  Report
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Department Badge */}
      {post.category && (
        <div className="mb-3">
          <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-cyan/10 text-cyan border border-cyan/20">
            {post.category.replace("_", " ").toUpperCase()}
          </span>
        </div>
      )}

      {/* Post Title */}
      {post.title && (
        <h3 className="text-base font-bold text-text-primary mb-2 leading-snug">{post.title}</h3>
      )}

      {/* Post Body */}
      <div className="mb-3">
        <div className="text-[14.5px] md:text-[15.5px] leading-[1.6] text-text-secondary whitespace-pre-wrap font-medium">
          {renderContentWithMentions(showFullContent ? post.content : displayContent)}
          {isTruncatable && !showFullContent && (
            <button
              onClick={() => setShowFullContent(true)}
              className="text-[13px] font-semibold text-brand mt-1 hover:text-brand-light transition-colors"
            >
              Read more
            </button>
          )}
        </div>
      </div>

      {/* Cover Image */}
      {post.coverImage && (
        <div className="mb-3 rounded-xl overflow-hidden border border-[var(--line)]">
          <img src={post.coverImage} alt="Post cover" className="w-full max-h-[400px] object-cover" />
        </div>
      )}

      {/* Attached Doc Preview */}
      {post.attachedDocId && (
        <Link
          href={`/library/${post.attachedDocId}`}
          className="flex items-center gap-3 bg-bg-surface-2 border border-[var(--line)] rounded-xl p-3 mb-3 hover:border-brand/30 transition-[border-color]"
        >
          <div className="w-2 h-2 rounded-full bg-brand-light flex-shrink-0" />
          <div className="flex-1 min-w-0">
            <p className="text-[13px] font-semibold text-text-primary truncate">{post.attachedDocTitle}</p>
            <p className="text-xs text-text-muted">{post.attachedDocCourseCode}</p>
          </div>
          <span className="text-text-disabled text-sm">→</span>
        </Link>
      )}

      {/* Tags */}
      {post.tags && post.tags.length > 0 && (
        <div className="flex gap-1.5 flex-wrap mb-3">
          {post.tags.map((tag) => (
            <Link
              href={"/search?q=" + encodeURIComponent(tag)}
              key={tag}
              className="text-xs font-medium text-text-muted bg-white/[0.04] rounded-full px-2.5 py-0.5 hover:bg-brand/10 hover:text-brand-light transition-all cursor-pointer"
            >
              #{tag}
            </Link>
          ))}
        </div>
      )}

      {/* Reactions + Actions Bar */}
      <div className="feed-responses flex items-center gap-0.5 md:gap-1 pt-3 border-t border-[var(--line)] overflow-visible -mx-1 px-1">
        {/* Facebook-style Reactions */}
        <div className="relative group/reactions flex items-center">
          {showMobileReactions && (
            <div
              className="fixed inset-0 z-40 bg-transparent"
              onClick={(e) => {
                e.stopPropagation();
                setShowMobileReactions(false);
              }}
            />
          )}

          <button
            aria-label={`${activeReaction || "Like"} · ${likesCount || 0} reactions`}
            aria-pressed={Boolean(activeReaction)}
            onClick={() => {
              if (isTouchDevice) {
                setShowMobileReactions(!showMobileReactions);
              } else {
                handleReaction(activeReaction || "like");
              }
            }}
            className={`flex items-center gap-1.5 px-2 md:px-3 py-1 md:py-1.5 rounded-full text-[12px] md:text-[13px] font-medium transition-all select-none shrink-0 relative z-50
              ${
                activeReaction
                  ? REACTION_CONFIG.find((r) => r.type === activeReaction)?.activeClass
                  : "text-text-muted hover:bg-white/[0.05] hover:text-text-secondary"
              }
            `}
          >
            <span className="text-[14px] md:text-base">
              {activeReaction ? REACTION_CONFIG.find((r) => r.type === activeReaction)?.emoji : "👍"}
            </span>
            <span className="capitalize">{activeReaction || "Like"}</span>
            <span className="ml-1 opacity-70">{likesCount > 0 ? likesCount : ""}</span>
          </button>

          {/* Reactions popup */}
          <div
            role="group"
            aria-label="Choose a reaction"
            className={`absolute bottom-full left-0 mb-1 items-center gap-1.5 bg-bg-surface-3 border border-[var(--line)] rounded-full px-2 py-1.5 shadow-[0_4px_24px_rgba(0,0,0,0.6)] z-50 animate-in fade-in slide-in-from-bottom-2 duration-200
            ${showMobileReactions ? "flex" : "hidden md:group-hover/reactions:flex group-focus-within/reactions:flex"}
          `}
          >
            {REACTION_CONFIG.map(({ type, emoji }) => (
              <button
                key={type}
                onClick={() => {
                  handleReaction(type);
                  setShowMobileReactions(false);
                }}
                className={`w-8 h-8 rounded-full flex items-center justify-center text-xl hover:scale-125 transition-transform origin-bottom ${activeReaction === type ? "bg-white/[0.1]" : ""}`}
                aria-label={type}
                title={type}
              >
                {emoji}
              </button>
            ))}
          </div>
        </div>

        {/* Separator */}
        <div className="w-px h-4 md:h-5 bg-white/[0.06] mx-0.5 shrink-0" />

        {/* Comment */}
        <button
          aria-label="Comments"
          onClick={() => setShowComments(!showComments)}
          className={`flex items-center gap-1 px-2 md:px-3 py-1 md:py-1.5 rounded-full text-[12px] md:text-[13px] font-medium transition-all shrink-0
            ${showComments ? "bg-white/[0.08] text-text-primary" : "text-text-muted hover:bg-white/[0.05] hover:text-text-secondary"}
          `}
        >
          <MessageCircle className="w-3.5 h-3.5 md:w-4 md:h-4" />
          <span>{post.commentsCount || comments.length || 0}</span>
        </button>

        {/* Share */}
        <button
          aria-label="Share post"
          onClick={handleShare}
          className="flex items-center gap-1 px-2 md:px-3 py-1 md:py-1.5 rounded-full text-text-muted text-[12px] md:text-[13px] font-medium hover:bg-white/[0.05] hover:text-text-secondary transition-all shrink-0"
        >
          <Share2 className="w-3.5 h-3.5 md:w-4 md:h-4" />
        </button>

        {/* Bookmark */}
        <button
          aria-label="Bookmark post"
          aria-pressed={isBookmarked}
          onClick={handleBookmark}
          className={`ml-auto flex items-center gap-1 px-2 md:px-3 py-1 md:py-1.5 rounded-full text-[12px] md:text-[13px] font-medium transition-all shrink-0
            ${isBookmarked ? "text-gold" : "text-text-muted hover:bg-white/[0.05] hover:text-text-secondary"}
          `}
        >
          <Bookmark className="w-3.5 h-3.5 md:w-4 md:h-4" fill={isBookmarked ? "currentColor" : "none"} />
        </button>
      </div>

      {/* Comments Modal Section */}
      {showComments && (
        <Sheet label="Comments" close={() => setShowComments(false)}>
          <div className="discussion">
            {/* Comments List */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4 no-scrollbar">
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
            <div className="p-4 border-t border-[var(--line)] bg-bg-surface-2 shrink-0 pb-[calc(76px+env(safe-area-inset-bottom))] sm:pb-4">
              <form onSubmit={handleCommentSubmit} className="flex flex-col gap-2">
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
                            className="flex items-center gap-3 px-3 py-2.5 hover:bg-white/[0.04] cursor-pointer transition-colors border-b border-[var(--line)] last:border-0"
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
                              <p className="text-[13px] font-bold text-text-primary truncate">
                                {u.displayName}
                              </p>
                              <p className="text-xs text-text-muted truncate">@{u.username}</p>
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
                          handleCommentSubmit(e);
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
    </article>
  );
}

'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { motion } from 'motion/react';
import {
  Heart,
  Flame,
  Lightbulb,
  Laugh,
  Sparkles,
  MessageCircle,
  Share2,
  Bookmark,
  MoreHorizontal,
} from 'lucide-react';
import type { FeedPostData, ReactionType } from '@/types';
import { useAuth } from '@/hooks/useAuth';
import { db } from '@/lib/firebase';
import { collection, query, where, getDocs, doc, setDoc, deleteDoc, updateDoc, increment, serverTimestamp, orderBy, onSnapshot, addDoc } from 'firebase/firestore';
import toast from 'react-hot-toast';

interface FeedPostProps {
  post: FeedPostData;
}

const REACTION_CONFIG: {
  type: ReactionType;
  emoji: string;
  icon: React.ElementType;
  activeClass: string;
}[] = [
  { type: 'like', emoji: '👍', icon: Heart, activeClass: 'bg-brand/12 border-brand/30 text-brand-light' },
  { type: 'love', emoji: '❤️', icon: Heart, activeClass: 'bg-red-500/10 border-red-500/25 text-red-400' },
  { type: 'fire', emoji: '🔥', icon: Flame, activeClass: 'bg-orange-500/10 border-orange-500/25 text-orange-400' },
  { type: 'insightful', emoji: '💡', icon: Lightbulb, activeClass: 'bg-yellow-500/10 border-yellow-500/25 text-yellow-400' },
  { type: 'funny', emoji: '😂', icon: Laugh, activeClass: 'bg-cyan/10 border-cyan/25 text-cyan-light' },
];

export default function FeedPost({ post }: FeedPostProps) {
  const [activeReaction, setActiveReaction] = useState<ReactionType | null>(null);
  const [isBookmarked, setIsBookmarked] = useState(false);
  const [showFullContent, setShowFullContent] = useState(false);
  const [likesCount, setLikesCount] = useState(post.likesCount || 0);
  const [showComments, setShowComments] = useState(false);
  const [comments, setComments] = useState<any[]>([]);
  const [newComment, setNewComment] = useState('');
  const [isSubmittingComment, setIsSubmittingComment] = useState(false);
  const { user } = useAuth();

  const displayContent = post.excerpt || post.content;
  const isTruncatable = displayContent.length > 280;

  // Fetch initial interaction state
  useEffect(() => {
    if (!user) return;
    const fetchInteractions = async () => {
      try {
        // Check reaction
        const reactionQ = query(collection(db, 'reactions'), where('targetId', '==', post.id), where('userId', '==', user.uid));
        const reactionSnap = await getDocs(reactionQ);
        if (!reactionSnap.empty) {
          setActiveReaction(reactionSnap.docs[0].data().reactionType as ReactionType);
        }

        // Check bookmark
        const bookmarkQ = query(collection(db, 'bookmarks'), where('targetId', '==', post.id), where('userId', '==', user.uid));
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
    const commentsQ = query(collection(db, 'feed', post.id, 'comments'), orderBy('createdAt', 'desc'));
    const unsub = onSnapshot(commentsQ, (snap) => {
      setComments(snap.docs.map(d => ({ id: d.id, ...d.data() })));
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
      setLikesCount(prev => Math.max(0, prev - 1));
    } else if (!oldReaction) {
      setLikesCount(prev => prev + 1);
    }

    try {
      const reactionRef = doc(db, 'reactions', `${user.uid}_${post.id}`);
      const postRef = doc(db, 'feed', post.id);

      if (isRemoving) {
        await deleteDoc(reactionRef);
        await updateDoc(postRef, { likesCount: increment(-1) });
      } else {
        await setDoc(reactionRef, {
          userId: user.uid,
          targetId: post.id,
          targetType: 'post',
          reactionType: type,
          createdAt: serverTimestamp()
        });
        if (!oldReaction) {
          await updateDoc(postRef, { likesCount: increment(1) });
        }
      }
    } catch (err) {
      console.error("Reaction failed", err);
      // Revert optimistic update
      setActiveReaction(oldReaction);
      if (isRemoving) setLikesCount(prev => prev + 1);
      else if (!oldReaction) setLikesCount(prev => Math.max(0, prev - 1));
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
      const bookmarkRef = doc(db, 'bookmarks', `${user.uid}_${post.id}`);
      if (wasBookmarked) {
        await deleteDoc(bookmarkRef);
      } else {
        await setDoc(bookmarkRef, {
          userId: user.uid,
          targetId: post.id,
          targetType: 'post',
          createdAt: serverTimestamp()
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

    setIsSubmittingComment(true);
    try {
      await addDoc(collection(db, 'feed', post.id, 'comments'), {
        authorId: user.uid,
        authorName: user.displayName,
        authorUsername: user.username,
        authorAvatar: user.profilePicture || '',
        content: newComment.trim(),
        createdAt: serverTimestamp()
      });
      await updateDoc(doc(db, 'feed', post.id), { commentsCount: increment(1) });
      setNewComment('');
    } catch (err) {
      console.error("Comment failed", err);
      toast.error("Failed to post comment");
    } finally {
      setIsSubmittingComment(false);
    }
  };

  const formatTime = (timestamp: FeedPostData['createdAt']) => {
    if (!timestamp) return 'just now';
    const seconds = timestamp?.seconds;
    if (!seconds) return 'just now';
    const diff = Math.floor((Date.now() / 1000) - seconds);
    if (diff < 60) return 'just now';
    if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
    if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
    return `${Math.floor(diff / 86400)}d ago`;
  };

  return (
    <motion.article
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
      className="bg-[rgba(20,20,38,0.7)] border border-white/[0.07] rounded-2xl p-[14px_14px] md:p-[18px_20px] mb-3 transition-[border-color] duration-200 hover:border-white/[0.11] overflow-hidden"
    >
      {/* Post Header */}
      <div className="flex items-start justify-between mb-3">
        <Link
          href={`/profile/${post.authorUsername}`}
          className="flex items-center gap-2.5 group"
        >
          <div className="w-10 h-10 rounded-full bg-bg-surface-3 border-2 border-white/[0.08] overflow-hidden flex-shrink-0">
            {post.authorAvatar ? (
              <img src={post.authorAvatar} alt={post.authorName} className="w-full h-full object-cover" />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-text-muted text-sm font-semibold">
                {post.authorName?.[0]?.toUpperCase() || '?'}
              </div>
            )}
          </div>
          <div>
            <span className="text-sm font-bold text-text-primary group-hover:text-brand-light transition-colors flex items-center gap-1.5">
              {post.authorName}
            </span>
            <span className="text-xs text-text-disabled">
              <span className="text-text-muted font-medium">@{post.authorUsername}</span>
              {' · '}
              {formatTime(post.createdAt)}
            </span>
          </div>
        </Link>
        <button className="w-8 h-8 rounded-[7px] flex items-center justify-center text-text-disabled hover:bg-white/[0.06] hover:text-text-muted transition-all">
          <MoreHorizontal className="w-4 h-4" />
        </button>
      </div>

      {/* Department Badge */}
      {post.category && (
        <div className="mb-3">
          <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-cyan/10 text-cyan border border-cyan/20">
            {post.category.replace('_', ' ').toUpperCase()}
          </span>
        </div>
      )}

      {/* Post Title */}
      {post.title && (
        <h3 className="text-base font-bold text-text-primary mb-2 leading-snug hover:text-brand-light transition-colors cursor-pointer">
          {post.title}
        </h3>
      )}

      {/* Post Body */}
      <div className="mb-3">
        <p className={`text-sm text-text-secondary leading-[22px] ${!showFullContent && isTruncatable ? 'line-clamp-4' : ''}`}>
          {displayContent}
        </p>
        {isTruncatable && !showFullContent && (
          <button
            onClick={() => setShowFullContent(true)}
            className="text-[13px] font-semibold text-brand mt-1 hover:text-brand-light transition-colors"
          >
            Read more
          </button>
        )}
      </div>

      {/* Cover Image */}
      {post.coverImage && (
        <div className="mb-3 rounded-xl overflow-hidden border border-white/[0.08]">
          <img src={post.coverImage} alt="Post cover" className="w-full max-h-[400px] object-cover" />
        </div>
      )}

      {/* Attached Doc Preview */}
      {post.attachedDocId && (
        <Link
          href={`/library/${post.attachedDocId}`}
          className="flex items-center gap-3 bg-[#111120] border border-white/[0.08] rounded-xl p-3 mb-3 hover:border-brand/30 transition-[border-color]"
        >
          <div className="w-2 h-2 rounded-full bg-brand-light flex-shrink-0" />
          <div className="flex-1 min-w-0">
            <p className="text-[13px] font-semibold text-text-primary truncate">{post.attachedDocTitle}</p>
            <p className="text-[11px] text-text-muted">{post.attachedDocCourseCode}</p>
          </div>
          <span className="text-text-disabled text-sm">→</span>
        </Link>
      )}

      {/* Tags */}
      {post.tags && post.tags.length > 0 && (
        <div className="flex gap-1.5 flex-wrap mb-3">
          {post.tags.map(tag => (
            <span
              key={tag}
              className="text-xs font-medium text-text-muted bg-white/[0.04] rounded-full px-2.5 py-0.5 hover:bg-brand/10 hover:text-brand-light transition-all cursor-pointer"
            >
              #{tag}
            </span>
          ))}
        </div>
      )}

      {/* Reactions + Actions Bar */}
      <div className="flex items-center gap-0.5 md:gap-1 pt-3 border-t border-white/[0.05] overflow-x-auto no-scrollbar -mx-1 px-1">
        {/* Reaction buttons */}
        {REACTION_CONFIG.map(({ type, emoji }) => (
          <button
            key={type}
            onClick={() => handleReaction(type)}
            className={`flex items-center gap-1 px-2 md:px-3 py-1 md:py-1.5 rounded-full text-[12px] md:text-[13px] font-medium transition-all duration-150 select-none shrink-0
              ${activeReaction === type
                ? REACTION_CONFIG.find(r => r.type === type)?.activeClass
                : 'text-text-muted hover:bg-white/[0.05] hover:text-text-secondary'
              }
              border border-transparent ${activeReaction === type ? '' : 'hover:border-white/[0.08]'}
              active:scale-[1.3] active:transition-transform
            `}
          >
            <span className="text-[14px] md:text-base">{emoji}</span>
            <span>{type === 'like' ? likesCount : ''}</span>
          </button>
        ))}

        {/* Separator */}
        <div className="w-px h-4 md:h-5 bg-white/[0.06] mx-0.5 shrink-0" />

        {/* Comment */}
        <button 
          onClick={() => setShowComments(!showComments)}
          className={`flex items-center gap-1 px-2 md:px-3 py-1 md:py-1.5 rounded-full text-[12px] md:text-[13px] font-medium transition-all shrink-0
            ${showComments ? 'bg-white/[0.08] text-text-primary' : 'text-text-muted hover:bg-white/[0.05] hover:text-text-secondary'}
          `}
        >
          <MessageCircle className="w-3.5 h-3.5 md:w-4 md:h-4" />
          <span>{post.commentsCount || comments.length || 0}</span>
        </button>

        {/* Share */}
        <button className="flex items-center gap-1 px-2 md:px-3 py-1 md:py-1.5 rounded-full text-text-muted text-[12px] md:text-[13px] font-medium hover:bg-white/[0.05] hover:text-text-secondary transition-all shrink-0">
          <Share2 className="w-3.5 h-3.5 md:w-4 md:h-4" />
        </button>

        {/* Bookmark */}
        <button
          onClick={handleBookmark}
          className={`ml-auto flex items-center gap-1 px-2 md:px-3 py-1 md:py-1.5 rounded-full text-[12px] md:text-[13px] font-medium transition-all shrink-0
            ${isBookmarked ? 'text-gold' : 'text-text-muted hover:bg-white/[0.05] hover:text-text-secondary'}
          `}
        >
          <Bookmark className="w-3.5 h-3.5 md:w-4 md:h-4" fill={isBookmarked ? 'currentColor' : 'none'} />
        </button>
      </div>

      {/* Comments Section */}
      {showComments && (
        <div className="mt-4 pt-4 border-t border-white/[0.05]">
          {/* Comment Form */}
          <form onSubmit={handleCommentSubmit} className="flex gap-3 mb-4">
            <div className="w-8 h-8 rounded-full bg-bg-surface-3 overflow-hidden shrink-0 mt-0.5">
              {user?.profilePicture ? (
                <img src={user.profilePicture} alt="" className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-xs font-bold text-text-muted">
                  {user?.displayName?.[0]?.toUpperCase() || '?'}
                </div>
              )}
            </div>
            <div className="flex-1 flex items-end gap-2 bg-white/[0.03] border border-white/[0.08] rounded-xl p-2 focus-within:border-brand/50 transition-colors">
              <textarea
                value={newComment}
                onChange={e => setNewComment(e.target.value)}
                placeholder="Write a comment..."
                className="w-full bg-transparent text-[13px] text-text-primary placeholder:text-text-disabled resize-none max-h-32 min-h-[20px] outline-none"
                rows={1}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleCommentSubmit(e);
                  }
                }}
              />
              <button 
                type="submit" 
                disabled={!newComment.trim() || isSubmittingComment}
                className="text-brand-light font-semibold text-[13px] px-2 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Post
              </button>
            </div>
          </form>

          {/* Comments List */}
          <div className="space-y-4 max-h-[300px] overflow-y-auto no-scrollbar pr-1">
            {comments.map(comment => (
              <div key={comment.id} className="flex gap-3">
                <Link href={`/profile/${comment.authorUsername}`} className="w-7 h-7 rounded-full bg-bg-surface-3 overflow-hidden shrink-0">
                  {comment.authorAvatar ? (
                    <img src={comment.authorAvatar} alt="" className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-[10px] font-bold text-text-muted">
                      {comment.authorName?.[0]?.toUpperCase()}
                    </div>
                  )}
                </Link>
                <div className="flex-1 bg-white/[0.02] border border-white/[0.04] rounded-tr-xl rounded-b-xl p-2.5">
                  <div className="flex items-center gap-1.5 mb-1">
                    <Link href={`/profile/${comment.authorUsername}`} className="text-[12px] font-bold text-text-secondary hover:text-brand-light transition-colors">
                      {comment.authorName}
                    </Link>
                    <span className="text-[10px] text-text-disabled">{formatTime(comment.createdAt)}</span>
                  </div>
                  <p className="text-[13px] text-text-secondary leading-snug whitespace-pre-wrap">{comment.content}</p>
                </div>
              </div>
            ))}
            {comments.length === 0 && (
              <p className="text-center text-text-disabled text-[13px] py-2">No comments yet. Be the first!</p>
            )}
          </div>
        </div>
      )}
    </motion.article>
  );
}

"use client";
import { useState, useRef } from "react";
import { useAuth } from "@/hooks/useAuth";
import { X, Image as ImageIcon, Hash, Send, Loader2, Smile, FileText, LinkIcon, AtSign } from "lucide-react";
import toast from "react-hot-toast";
import { collection, query, where, getDocs, limit } from "firebase/firestore";
import { db } from "@/lib/firebase";
import PrivacySelector, { PrivacyType } from "@/components/common/PrivacySelector";

const MAX_CHARS = 500;

const CATEGORIES = [
  { id: "academic", label: "Academic", emoji: "📚" },
  { id: "campus_news", label: "Campus News", emoji: "📢" },
  { id: "tech", label: "Tech", emoji: "💻" },
  { id: "lifestyle", label: "Lifestyle", emoji: "🌟" },
  { id: "opinions", label: "Opinions", emoji: "🗣️" },
  { id: "question", label: "Question", emoji: "❓" },
];

interface FeedComposerProps {
  isOpen: boolean;
  onClose: () => void;
  onPost?: (post: { 
    title?: string; 
    content: string; 
    category: string; 
    tags: string[]; 
    imageUrl?: string;
    privacy: string;
    allowedDepartments: string[];
    allowedLevels: string[];
  }) => void;
}

export default function FeedComposer({ isOpen, onClose, onPost }: FeedComposerProps) {
  const { user } = useAuth();
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [category, setCategory] = useState("");
  const [tags, setTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [uploadingImage, setUploadingImage] = useState(false);
  const [posting, setPosting] = useState(false);
  const [privacy, setPrivacy] = useState<PrivacyType>("public");
  const [allowedDepartments, setAllowedDepartments] = useState<string[]>([]);
  const [allowedLevels, setAllowedLevels] = useState<string[]>([]);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Mentions
  const [mentionQuery, setMentionQuery] = useState("");
  const [mentionResults, setMentionResults] = useState<any[]>([]);
  const [showMentions, setShowMentions] = useState(false);
  const [cursorPos, setCursorPos] = useState(0);

  const avatarUrl = user?.profilePicture || `https://api.dicebear.com/7.x/avataaars/svg?seed=${user?.username || "anon"}`;
  const charCount = content.length;
  const canPost = (content.trim().length > 0 || imageUrl) && content.length <= MAX_CHARS;

  const handleAddTag = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && tagInput.trim() && tags.length < 5) {
      e.preventDefault();
      const tag = tagInput.trim().replace(/^#/, "");
      if (tag && !tags.includes(tag)) {
        setTags([...tags, tag]);
      }
      setTagInput("");
    }
  };

  const removeTag = (t: string) => setTags(tags.filter(tag => tag !== t));

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImage(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setImageUrl(data.url);
    } catch (err: any) {
      toast.error("Failed to upload image");
    } finally {
      setUploadingImage(false);
    }
  };

  const handlePost = async () => {
    if (!canPost) return;
    setPosting(true);
    try {
      await onPost?.({ 
        title: title.trim(), 
        content, 
        category, 
        tags, 
        imageUrl, 
        privacy, 
        allowedDepartments, 
        allowedLevels 
      });
      toast.success("Post published! 🎉");
      setTitle("");
      setContent("");
      setCategory("");
      setTags([]);
      setImageUrl("");
      setPrivacy("public");
      setAllowedDepartments([]);
      setAllowedLevels([]);
      onClose();
    } catch {
      toast.error("Failed to post");
    } finally {
      setPosting(false);
    }
  };

  const autoResize = async (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const val = e.target.value;
    setContent(val);
    const el = e.target;
    el.style.height = "auto";
    el.style.height = Math.min(el.scrollHeight, 240) + "px";

    // Handle mentions
    const cursor = el.selectionStart;
    setCursorPos(cursor);
    const textBeforeCursor = val.slice(0, cursor);
    const words = textBeforeCursor.split(/\s/);
    const lastWord = words[words.length - 1];

    if (lastWord.startsWith("@") && lastWord.length >= 1) {
      const qText = lastWord.slice(1).toLowerCase();
      setMentionQuery(qText);
      setShowMentions(true);
      // Fetch users
      try {
        const usersRef = collection(db, "users");
        let fetchedUsers: any[] = [];
        if (qText) {
          const q = query(usersRef, where("username", ">=", qText), where("username", "<=", qText + "\uf8ff"), limit(5));
          const snap = await getDocs(q);
          fetchedUsers = snap.docs.map(d => ({ id: d.id, ...d.data() }));
        } else {
          const q = query(usersRef, limit(5));
          const snap = await getDocs(q);
          fetchedUsers = snap.docs.map(d => ({ id: d.id, ...d.data() }));
        }

        const matches: any[] = [];
        if ("all".startsWith(qText)) {
          matches.push({
            id: "special-all",
            username: "all",
            displayName: "📢 Mention Everyone",
            profilePicture: "https://api.dicebear.com/7.x/identicon/svg?seed=all",
            isSpecial: true
          });
        }
        if ("class".startsWith(qText)) {
          matches.push({
            id: "special-class",
            username: "class",
            displayName: "👥 Mention Class/Level",
            profilePicture: "https://api.dicebear.com/7.x/identicon/svg?seed=class",
            isSpecial: true
          });
        }

        setMentionResults([...matches, ...fetchedUsers.filter(u => u.username !== "all" && u.username !== "class")]);
      } catch (err) {
        console.error(err);
      }
    } else {
      setShowMentions(false);
    }
  };

  const handleMentionSelect = (username: string) => {
    const textBeforeCursor = content.slice(0, cursorPos);
    const textAfterCursor = content.slice(cursorPos);
    const words = textBeforeCursor.split(/\s/);
    words.pop(); // Remove the typed @query
    const newTextBefore = words.join(" ") + (words.length > 0 ? " " : "") + `@${username}\u200b `;
    setContent(newTextBefore + textAfterCursor);
    setShowMentions(false);
    if (textareaRef.current) {
      textareaRef.current.focus();
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[200] flex items-end sm:items-center justify-center"
      style={{ background: "rgba(8,8,16,0.80)", backdropFilter: "blur(6px)" }}
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-[540px] bg-bg-surface-2 rounded-t-[20px] sm:rounded-[20px] max-h-[85vh] overflow-y-auto"
        style={{
          border: "1px solid rgba(255,255,255,0.10)",
          boxShadow: "0 -8px 40px rgba(0,0,0,0.5)",
          animation: "card-enter 0.25s cubic-bezier(0.34,1.56,0.64,1) both",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 sm:px-5 py-3.5" style={{ borderBottom: "1px solid rgba(255,255,255,0.07)" }}>
          <button onClick={onClose} className="w-8 h-8 rounded-full flex items-center justify-center text-text-muted hover:bg-white/[0.08] hover:text-text-primary transition-all">
            <X className="w-5 h-5" />
          </button>
          <span className="text-[14px] font-bold text-text-primary">Create Post</span>
          <button
            onClick={handlePost}
            disabled={!canPost || posting}
            className="h-8 px-4 rounded-full text-[13px] font-bold text-white transition-all disabled:opacity-40 disabled:cursor-not-allowed"
            style={{
              background: canPost ? "linear-gradient(135deg, #7C3AED, #A855F7)" : "rgba(255,255,255,0.08)",
              boxShadow: canPost ? "0 4px 14px rgba(124,58,237,0.4)" : "none",
            }}
          >
            {posting ? <Loader2 className="w-4 h-4 animate-spin" /> : "Post"}
          </button>
        </div>

        {/* Compose Area */}
        <div className="px-4 sm:px-5 py-4">
          <div className="flex gap-3">
            <img
              src={avatarUrl}
              alt={user?.displayName || "User"}
              className="w-10 h-10 rounded-full border border-white/10 object-cover shrink-0"
            />
            <div className="flex-1 min-w-0 flex flex-col gap-2">
              <p className="text-[13px] font-semibold text-text-primary mb-1">{user?.displayName || "You"}</p>
              
              {/* Optional Title */}
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Optional title..."
                className="w-full bg-transparent text-[16px] font-bold text-text-primary placeholder:text-text-disabled outline-hidden"
              />

              <div className="relative">
                <textarea
                  ref={textareaRef}
                  value={content}
                  onChange={autoResize}
                  onClick={autoResize as any}
                  onKeyUp={autoResize as any}
                  placeholder="What's happening on campus? Share updates, tips, or questions..."
                  className="w-full bg-transparent text-[14px] text-text-primary placeholder:text-text-disabled resize-none outline-hidden leading-[22px] min-h-[60px]"
                  maxLength={MAX_CHARS + 50}
                  autoFocus
                />

                {/* Mentions Dropdown */}
                {showMentions && mentionResults.length > 0 && (
                  <div className="absolute top-full left-0 mt-1 z-[100] w-[240px] bg-[#16162A] border border-white/[0.1] rounded-xl shadow-[0_8px_32px_rgba(0,0,0,0.8)] overflow-hidden max-h-[200px] overflow-y-auto">
                    {mentionResults.map(u => (
                      <div 
                        key={u.id}
                        onClick={() => handleMentionSelect(u.username)}
                        className="flex items-center gap-3 px-3 py-2.5 hover:bg-white/[0.04] cursor-pointer transition-colors border-b border-white/[0.04] last:border-0"
                      >
                        <img src={u.profilePicture || `https://api.dicebear.com/7.x/avataaars/svg?seed=${u.username}`} alt="" className="w-7 h-7 rounded-full object-cover shrink-0" />
                        <div className="min-w-0">
                          <p className="text-[13px] font-bold text-text-primary truncate">{u.displayName}</p>
                          <p className="text-[11px] text-text-muted truncate">@{u.username}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Image Preview */}
              {imageUrl && (
                <div className="relative mt-2 rounded-xl overflow-hidden border border-white/[0.08]">
                  <img src={imageUrl} alt="Upload preview" className="w-full max-h-[300px] object-cover" />
                  <button onClick={() => setImageUrl("")} className="absolute top-2 right-2 w-8 h-8 rounded-full bg-black/60 text-white flex items-center justify-center hover:bg-black/80 transition-all">
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              {/* Privacy Selector */}
              <div className="mt-4 border-t border-white/[0.06] pt-4">
                <PrivacySelector
                  privacy={privacy}
                  onChangePrivacy={setPrivacy}
                  allowedDepartments={allowedDepartments}
                  onChangeAllowedDepartments={setAllowedDepartments}
                  allowedLevels={allowedLevels}
                  onChangeAllowedLevels={setAllowedLevels}
                  userDept={user?.department}
                  userLevel={user?.currentLevel}
                />
              </div>
            </div>
          </div>

          {/* Tags */}
          {tags.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mt-2 ml-[52px]">
              {tags.map(t => (
                <span key={t} className="flex items-center gap-1 text-[12px] font-semibold px-2 py-[3px] rounded-full bg-brand/10 text-brand-light border border-brand/20">
                  #{t}
                  <button onClick={() => removeTag(t)} className="hover:text-white transition-colors">
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>
          )}

          {/* Category */}
          {category && (
            <div className="flex items-center gap-1.5 mt-2 ml-[52px]">
              <span className="text-[12px] font-semibold px-2.5 py-1 rounded-full bg-cyan/10 text-cyan border border-cyan/20">
                {CATEGORIES.find(c => c.id === category)?.emoji} {CATEGORIES.find(c => c.id === category)?.label}
              </span>
              <button onClick={() => setCategory("")} className="text-text-disabled hover:text-text-primary">
                <X className="w-3 h-3" />
              </button>
            </div>
          )}
        </div>

        {/* Bottom Tools */}
        <div className="px-4 sm:px-5 py-3" style={{ borderTop: "1px solid rgba(255,255,255,0.07)" }}>
          {/* Category Picker */}
          <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-2.5 -mx-1 px-1">
            <input type="file" id="feed-image-upload" className="hidden" accept="image/*" onChange={handleImageUpload} />
            <button
              onClick={() => document.getElementById("feed-image-upload")?.click()}
              disabled={uploadingImage}
              className="shrink-0 flex items-center justify-center w-[30px] h-[30px] rounded-full bg-white/[0.04] text-text-muted hover:bg-white/[0.08] hover:text-text-primary transition-all disabled:opacity-50"
            >
              {uploadingImage ? <Loader2 className="w-4 h-4 animate-spin" /> : <ImageIcon className="w-4 h-4" />}
            </button>
            <div className="w-px h-[20px] bg-white/[0.1] mx-1 my-auto shrink-0" />
            {CATEGORIES.map(cat => (
              <button
                key={cat.id}
                onClick={() => setCategory(category === cat.id ? "" : cat.id)}
                className={`shrink-0 flex items-center gap-1 px-2.5 py-[6px] rounded-full text-[11px] font-semibold transition-all ${
                  category === cat.id
                    ? "bg-brand/20 text-brand-light border border-brand/30"
                    : "bg-white/[0.04] text-text-muted border border-white/[0.08] hover:bg-white/[0.08]"
                }`}
              >
                <span className="text-[13px]">{cat.emoji}</span>
                {cat.label}
              </button>
            ))}
          </div>

          {/* Tag Input + Char Count */}
          <div className="flex items-center gap-2 mt-2">
            <div className="flex items-center gap-1.5 flex-1 bg-white/[0.04] border border-white/[0.08] rounded-full px-3 py-[6px]">
              <Hash className="w-3.5 h-3.5 text-text-disabled shrink-0" />
              <input
                type="text"
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={handleAddTag}
                placeholder={tags.length >= 5 ? "Max 5 tags" : "Add tag (press Enter)"}
                disabled={tags.length >= 5}
                className="flex-1 bg-transparent text-[12px] text-text-primary placeholder:text-text-disabled outline-hidden"
              />
            </div>
            <span className={`text-[12px] font-semibold shrink-0 ${
              charCount > MAX_CHARS ? "text-error" : charCount > MAX_CHARS * 0.9 ? "text-warning" : "text-text-disabled"
            }`}>
              {charCount}/{MAX_CHARS}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

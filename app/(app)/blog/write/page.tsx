"use client";
import { SectionHead } from "@/components/ui/Workspace";
import { type MemberSuggestion, suggestMembers, accountFetch } from "@/lib/api-client";

import { useState, useRef, useMemo, useCallback, useEffect, Suspense } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import { db } from "@/lib/firebase";
import PrivacySelector, { PrivacyType } from "@/components/common/PrivacySelector";
import StarterKit from "@tiptap/starter-kit";
import Placeholder from "@tiptap/extension-placeholder";
import Underline from "@tiptap/extension-underline";
import TLink from "@tiptap/extension-link";
import TextAlign from "@tiptap/extension-text-align";
import {
  ChevronDown,
  SlidersHorizontal,
  MoreHorizontal,
  Bold,
  Italic,
  Underline as UnderlineIcon,
  Strikethrough,
  Code,
  Heading1,
  Heading2,
  Heading3,
  List,
  ListOrdered,
  Quote,
  Minus,
  Link2,
  Undo2,
  Redo2,
  Upload,
  X,
  Save,
  Send,
  Loader2,
  AlignLeft,
  AlignCenter,
  AlignRight,
  AlignJustify,
} from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import toast from "react-hot-toast";

const CATEGORIES = [
  { id: "campus_news", label: "Campus News", emoji: "📢" },
  { id: "academic", label: "Academic", emoji: "📚" },
  { id: "tech", label: "Tech", emoji: "💻" },
  { id: "career", label: "Career", emoji: "💼" },
  { id: "opinions", label: "Opinions", emoji: "🗣️" },
  { id: "lifestyle", label: "Lifestyle", emoji: "🌟" },
];

export default function WriteBlogPage() {
  return (
    <Suspense fallback={<div className="py-20 text-center text-brand">Loading editor...</div>}>
      <WriteBlogPageContent />
    </Suspense>
  );
}

function WriteBlogPageContent() {
  const router = useRouter();
  const { user } = useAuth();
  const [title, setTitle] = useState("");
  const [allTools, setAllTools] = useState(false);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [category, setCategory] = useState("");
  const [tags, setTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState("");
  const [coverImage, setCoverImage] = useState("");
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [isPublishing, setIsPublishing] = useState(false);
  const [hasDraft, showDraft] = useState(false);
  const [savedVersion, setSavedVersion] = useState("");

  const [showLinkForm, setShowLinkForm] = useState(false);
  const [linkUrl, setLinkUrl] = useState("");
  const coverRef = useRef<HTMLInputElement>(null);
  const titleRef = useRef<HTMLTextAreaElement>(null);
  const [, forceUpdate] = useState(0);
  const [privacy, setPrivacy] = useState<PrivacyType>("public");
  const [allowedDepartments, setAllowedDepartments] = useState<string[]>([]);
  const [allowedLevels, setAllowedLevels] = useState<string[]>([]);

  const [showMentions, setShowMentions] = useState(false);
  const [, setMentionQuery] = useState("");
  const [mentionResults, setMentionResults] = useState<(MemberSuggestion & { isSpecial?: boolean })[]>([]);
  const [mentionPos, setMentionPos] = useState({ top: 0, left: 0 });

  const checkMentions = useCallback(async (editorInstance: import("@tiptap/core").Editor) => {
    if (!editorInstance) return;
    const { selection } = editorInstance.state;
    const from = selection.from;
    const textBeforeCursor = editorInstance.state.doc.textBetween(Math.max(0, from - 30), from, " ", " ");
    const words = textBeforeCursor.split(/\s/);
    const lastWord = words[words.length - 1];

    if (lastWord.startsWith("@") && lastWord.length >= 1) {
      const qText = lastWord.slice(1).toLowerCase();
      setMentionQuery(qText);
      setShowMentions(true);

      try {
        const domCoords = editorInstance.view.coordsAtPos(from);
        const editorEl = editorInstance.view.dom;
        const rect = editorEl.getBoundingClientRect();
        setMentionPos({
          top: domCoords.bottom - rect.top + editorEl.offsetTop,
          left: domCoords.left - rect.left + editorEl.offsetLeft,
        });
      } catch {}

      // Fetch users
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
  }, []);

  const handleMentionSelect = (username: string) => {
    if (!editor) return;
    const { selection } = editor.state;
    const from = selection.from;
    const textBeforeCursor = editor.state.doc.textBetween(Math.max(0, from - 30), from, " ", " ");
    const words = textBeforeCursor.split(/\s/);
    const lastWord = words[words.length - 1];

    // Calculate the start position of the typed word
    const startPos = from - lastWord.length;

    editor.chain().focus().insertContentAt({ from: startPos, to: from }, `@${username}\u200b `).run();

    setShowMentions(false);
  };

  const extensions = useMemo(
    () => [
      StarterKit.configure({ link: false, underline: false, heading: { levels: [1, 2, 3] } }),
      Placeholder.configure({ placeholder: "Write your story here…" }),
      Underline,
      TLink.configure({ openOnClick: false }),
      TextAlign.configure({
        types: ["heading", "paragraph"],
      }),
    ],
    [],
  );

  const editor = useEditor({
    immediatelyRender: false,
    extensions,
    content: "",
    onUpdate: ({ editor: ed }) => {
      forceUpdate((n) => n + 1);
      checkMentions(ed);
    },
    onSelectionUpdate: ({ editor: ed }) => {
      forceUpdate((n) => n + 1);
      checkMentions(ed);
    },
    editorProps: {
      attributes: {
        role: "textbox",
        "aria-label": "Article body",
        "aria-multiline": "true",
        class:
          "prose prose-invert max-w-none focus:outline-hidden min-h-[400px] px-0 py-6 text-text-secondary text-[15px] leading-[26px]",
      },
    },
  });

  const wordCount = editor?.getText().trim().split(/\s+/).filter(Boolean).length || 0;
  const readingTime = Math.max(1, Math.ceil(wordCount / 200));

  const searchParams = useSearchParams();
  const editPostId = searchParams.get("edit");
  const [loadingPost, setLoadingPost] = useState(false);
  const [originalSlug, setOriginalSlug] = useState("");

  const uid = user?.uid,
    userRole = user?.role;
  useEffect(() => {
    if (!editPostId || !editor || !uid) return;

    async function loadPostData() {
      setLoadingPost(true);
      try {
        const { doc, getDoc } = await import("firebase/firestore");
        const docRef = doc(db, "posts", editPostId!);
        const snap = await getDoc(docRef);
        if (snap.exists()) {
          const data = snap.data();
          if (
            data.authorId !== uid &&
            (userRole as string) !== "super_admin" &&
            (userRole as string) !== "admin"
          ) {
            toast.error("You don't have permission to edit this post.");
            router.push("/blog");
            return;
          }

          setTitle(data.title || "");
          setCategory(data.category || "");
          setTags(data.tags || []);
          setCoverImage(data.coverImage || "");
          setPrivacy((data.privacy as PrivacyType) || "public");
          setAllowedDepartments(data.allowedDepartments || []);
          setAllowedLevels(data.allowedLevels || []);
          setOriginalSlug(data.slug || "");

          // Prepopulate editor content
          editor?.commands.setContent(data.content || "");
        } else {
          toast.error("Post not found.");
        }
      } catch (err) {
        console.error("Error loading post for editing:", err);
        toast.error("Failed to load post data.");
      } finally {
        setLoadingPost(false);
      }
    }
    loadPostData();
  }, [editPostId, editor, uid, userRole, router]);

  const handleCoverUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) return toast.error("Cover image must be under 4 MB.");
    setCoverFile(file);
    const reader = new FileReader();
    reader.onloadend = () => setCoverImage(reader.result as string);
    reader.readAsDataURL(file);
  };

  const handleTagAdd = (e: React.KeyboardEvent) => {
    if ((e.key === "Enter" || e.key === ",") && tagInput.trim()) {
      e.preventDefault();
      const tag = tagInput.trim().replace(/^#/, "");
      if (tag && !tags.includes(tag) && tags.length < 5) {
        setTags([...tags, tag]);
      }
      setTagInput("");
    }
  };

  const handleTitleResize = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setTitle(e.target.value);
    e.target.style.height = "auto";
    e.target.style.height = e.target.scrollHeight + "px";
  };

  const handleSetLink = () => {
    if (!/^https?:\/\//i.test(linkUrl)) return toast.error("Enter a full web address.");
    if (linkUrl && editor) {
      editor.chain().focus().setLink({ href: linkUrl }).run();
      setLinkUrl("");
      setShowLinkForm(false);
    }
  };

  const draftKey = `sphere.article.${user?.uid}.${editPostId || "new"}`;
  const version = () =>
    JSON.stringify({
      title,
      category,
      tags,
      content: editor?.getHTML(),
      privacy,
      allowedDepartments,
      allowedLevels,
      cover: coverFile ? "" : coverImage,
    });
  useEffect(() => {
    if (!user) return;
    const timer = setTimeout(() => {
      try {
        showDraft(!!localStorage.getItem(draftKey));
      } catch {}
    }, 0);
    return () => clearTimeout(timer);
  }, [draftKey, user]);
  function handleSaveDraft() {
    if (!user || !editor) return;
    try {
      const draft = version();
      localStorage.setItem(draftKey, draft);
      setSavedVersion(draft);
      showDraft(false);
      toast.success(
        coverFile
          ? "Text saved on this device. Reselect your cover after reopening."
          : "Draft saved on this device.",
      );
    } catch {
      toast.error("Couldn’t save the draft. Check your browser storage.");
    }
  }
  function restore() {
    if (!editor) return;
    try {
      const draft = JSON.parse(localStorage.getItem(draftKey) || "null");
      if (!draft || !Array.isArray(draft.tags)) throw new Error();
      setTitle(draft.title);
      setCategory(draft.category);
      setTags(draft.tags);
      setPrivacy(draft.privacy);
      setAllowedDepartments(draft.allowedDepartments);
      setAllowedLevels(draft.allowedLevels);
      setCoverImage(draft.cover || "");
      setCoverFile(null);
      editor.commands.setContent(draft.content || "");
      showDraft(false);
      requestAnimationFrame(() => {
        if (titleRef.current) titleRef.current.style.height = titleRef.current.scrollHeight + "px";
      });
    } catch {
      toast.error("This draft couldn’t be restored.");
    }
  }
  function discard() {
    try {
      localStorage.removeItem(draftKey);
      showDraft(false);
      setSavedVersion("");
    } catch {
      toast.error("Couldn’t remove the draft.");
    }
  }

  function revealOptions() {
    setOptionsOpen(true);
    requestAnimationFrame(() =>
      document.getElementById("article-options")?.scrollIntoView({ block: "nearest" }),
    );
  }
  const handlePublish = async () => {
    if (user?.approvalStatus !== "approved") return toast.error("Account approval is required to publish.");
    if (privacy === "custom" && !allowedLevels.length && !allowedDepartments.length) {
      revealOptions();
      return toast.error("Choose a department or level.");
    }
    if (!title.trim()) return toast.error("Please add a title.");
    if (!editor || editor.isEmpty) return toast.error("Content cannot be empty.");
    if (!category) {
      revealOptions();
      return toast.error("Please select a category.");
    }
    if (!user) return toast.error("You must be logged in.");

    const uid = user.uid;
    const authorName = user.displayName;
    const authorUsername = user.username;
    const authorAvatar = user.profilePicture || "";

    setIsPublishing(true);
    let uploadedCoverUrl = coverImage;

    try {
      if (coverFile) {
        toast.loading("Uploading cover image...", { id: "blog-publish" });
        const fd = new FormData();
        fd.append("file", coverFile);
        const res = await accountFetch("/api/upload", { method: "POST", body: fd });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error);
        uploadedCoverUrl = data.url;
      }

      toast.loading(editPostId ? "Updating post..." : "Publishing post...", { id: "blog-publish" });
      const { collection, addDoc, doc, updateDoc, Timestamp } = await import("firebase/firestore");
      const { db } = await import("@/lib/firebase");

      const baseSlug = title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)+/g, "");
      const slug = editPostId ? originalSlug : `${baseSlug}-${Math.random().toString(36).substring(2, 8)}`;
      const excerptText = editor.state.doc.textContent.substring(0, 160) + "...";

      const payload = {
        title: title.trim(),
        coverImage: uploadedCoverUrl,
        excerpt: excerptText,
        content: editor.getHTML(),
        readingTimeMinutes: Math.max(1, Math.ceil(wordCount / 200)),
        category,
        tags,
        privacy,
        allowedDepartments,
        allowedLevels,
        updatedAt: Timestamp.now(),
      };

      if (editPostId) {
        await updateDoc(doc(db, "posts", editPostId), payload);
        toast.success("Blog updated successfully!", { id: "blog-publish" });
      } else {
        const docRef = await addDoc(collection(db, "posts"), {
          ...payload,
          slug,
          authorId: uid,
          authorName,
          authorUsername,
          authorAvatar,
          likesCount: 0,
          commentsCount: 0,
          viewCount: 0,
          bookmarksCount: 0,
          isPublished: true,
          isFeatured: false,
          createdAt: Timestamp.now(),
          publishedAt: Timestamp.now(),
        });
        // Notify subscribers in background
        try {
          const { notifySubscribersOfPost } = await import("@/lib/firestore");
          notifySubscribersOfPost(uid, authorName || user.username || "Someone", docRef.id, title.trim());
        } catch (err) {
          console.error("Failed to notify subscribers of blog post:", err);
        }

        // Check mentions in blog content
        const blogText = editor.state.doc.textContent;
        const hasAll = blogText.includes("@all\u200b") || blogText.includes("@All\u200b");
        const hasClass = blogText.includes("@class\u200b") || blogText.includes("@Class\u200b");
        const mentionRegex = /@([a-zA-Z0-9_]+)/g;
        const matches = [...blogText.matchAll(mentionRegex)];
        const usernames = [...new Set(matches.map((match) => match[1]))];
        const specificUsernames = usernames.filter(
          (u) => u.toLowerCase() !== "all" && u.toLowerCase() !== "class",
        );

        if (specificUsernames.length > 0 || hasAll || hasClass) {
          try {
            const { resolveMentionRecipients } = await import("@/lib/firestore");
            const recipientIds = await resolveMentionRecipients(uid, specificUsernames, hasAll, hasClass);
            if (recipientIds.length > 0) {
              accountFetch("/api/notifications/send", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  type: "mention",
                  recipientId: recipientIds,
                  senderId: uid,
                  senderName: authorName || authorUsername || "Someone",
                  senderAvatar: authorAvatar,
                  targetId: docRef.id,
                  targetType: "blog",
                  message: "mentioned you in a blog post.",
                  data: {
                    blogSlug: slug,
                    senderUsername: authorUsername || "",
                  },
                }),
              }).catch((err) => console.error("Error triggering blog post mention notification:", err));
            }
          } catch (err) {
            console.error("Failed to resolve mention recipients for blog post:", err);
          }
        }

        toast.success("Blog published successfully!", { id: "blog-publish" });
      }

      discard();
      router.push("/blog");
    } catch (err: unknown) {
      toast.error("Failed to publish: " + (err instanceof Error ? err.message : "Please try again."), {
        id: "blog-publish",
      });
    } finally {
      setIsPublishing(false);
    }
  };

  const toolbarBtn = (active: boolean) =>
    `w-[34px] h-[34px] rounded-[7px] flex items-center justify-center text-sm transition-all ${
      active
        ? "bg-brand/30 text-white ring-1 ring-brand/50 shadow-[0_0_8px_rgba(91,82,242,0.3)]"
        : "text-text-muted hover:bg-white/[0.07] hover:text-text-primary"
    }`;

  if (loadingPost) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="w-7 h-7 text-brand-light animate-spin" />
      </div>
    );
  }

  return (
    <div className="writing-page">
      <SectionHead
        title={editPostId ? "Edit article" : "New article"}
        description={
          savedVersion && version() === savedVersion
            ? "Draft text saved on this device."
            : `${wordCount} words · ${readingTime} min read`
        }
      >
        <div className="flex gap-2 flex-wrap">
          <button onClick={handleSaveDraft} className="ws-btn soft" disabled={!editor || isPublishing}>
            <Save size={16} />
            Save draft
          </button>
          <button
            className="ws-btn"
            onClick={handlePublish}
            disabled={isPublishing || user?.approvalStatus !== "approved"}
          >
            <Send size={16} />
            {isPublishing ? "Publishing…" : editPostId ? "Update" : "Publish"}
          </button>
        </div>
      </SectionHead>
      {hasDraft && (
        <div className="ws-notice">
          <div>There’s a saved draft on this device.</div>
          <button className="ws-btn soft" onClick={restore}>
            Restore draft
          </button>
          <button onClick={discard}>Discard</button>
        </div>
      )}
      {savedVersion && !hasDraft && (
        <button className="mb-4 text-sm text-brand-light" onClick={discard}>
          Remove saved copy from this device
        </button>
      )}
      <div className="ws-box editor-paper">
        <button
          className="writer-options"
          aria-controls="article-options"
          aria-expanded={optionsOpen}
          onClick={() => setOptionsOpen(!optionsOpen)}
        >
          <SlidersHorizontal size={20} />
          <span>
            <strong>Article settings</strong>
            <small>
              {CATEGORIES.find((c) => c.id === category)?.label || "Cover, category and tags"} ·{" "}
              {
                { public: "Everyone", department: "Department", level: "Level", custom: "Custom audience" }[
                  privacy
                ]
              }
            </small>
          </span>
          <ChevronDown size={19} />
        </button>
        <div id="article-options" data-expanded={optionsOpen}>
          {/* Cover Image Upload */}
          <div
            role={!coverImage ? "button" : undefined}
            tabIndex={coverImage ? undefined : 0}
            onKeyDown={(e) => {
              if (!coverImage && (e.key === "Enter" || e.key === " ")) {
                e.preventDefault();
                coverRef.current?.click();
              }
            }}
            onClick={() => !coverImage && coverRef.current?.click()}
            className={`w-full h-[150px] rounded-[14px] mb-6 flex flex-col items-center justify-center gap-2.5 cursor-pointer transition-all relative overflow-hidden ${
              coverImage
                ? "border-0"
                : "bg-brand/[0.04] border-2 border-dashed border-[var(--line)] hover:border-brand/30 hover:bg-brand/[0.06]"
            }`}
          >
            <input
              ref={coverRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleCoverUpload}
            />
            {coverImage ? (
              <>
                <img src={coverImage} alt="Cover" className="absolute inset-0 w-full h-full object-cover" />
                <div className="absolute inset-0 bg-black/40 flex items-center justify-center gap-3 opacity-100 transition-opacity">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      coverRef.current?.click();
                    }}
                    className="h-9 px-4 rounded-lg bg-white/15 text-text-primary text-[13px] font-semibold transition-all hover:bg-white/25"
                  >
                    Change
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setCoverImage("");
                      setCoverFile(null);
                    }}
                    className="h-9 px-4 rounded-lg bg-error/15 border border-error/30 text-error text-[13px] font-semibold hover:bg-error/25 transition-all"
                  >
                    Remove
                  </button>
                </div>
              </>
            ) : (
              <>
                <Upload className="w-6 h-6 text-text-disabled" />
                <p className="text-sm text-text-disabled">
                  Choose a <span className="text-brand-light font-semibold">cover image</span>
                </p>
              </>
            )}
          </div>

          {/* Post Meta Row: Category + Tags */}
          <div className="flex items-center gap-3 mb-5 flex-wrap">
            <select
              className="category-choice"
              aria-label="Article category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              <option value="">Choose category</option>
              {CATEGORIES.map((c) => (
                <option value={c.id} key={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
            {/* Tags */}
            <div className="flex-1 min-w-[200px] flex items-center gap-1.5 flex-wrap bg-white/[0.04] border border-[var(--line)] rounded-lg px-3 min-h-[36px] focus-within:border-brand focus-within:shadow-[0_0_0_3px_rgba(91,82,242,0.12)]">
              {tags.map((tag) => (
                <span
                  key={tag}
                  className="inline-flex items-center gap-1 bg-brand/[0.12] border border-brand/25 rounded-full px-2 py-0.5 text-xs font-semibold text-brand-light"
                >
                  #{tag}
                  <button
                    aria-label={"Remove " + tag}
                    onClick={() => setTags(tags.filter((t) => t !== tag))}
                    className="text-brand/60 hover:text-brand-light transition-colors"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
              <input
                type="text"
                placeholder={tags.length === 0 ? "Add tags (press Enter)" : ""}
                aria-label="Article tag"
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={handleTagAdd}
                className="flex-1 min-w-[80px] bg-transparent border-none outline-hidden text-[13px] text-text-secondary placeholder:text-text-disabled py-1"
              />
            </div>
          </div>

          {/* Privacy Configuration */}
          <div className="mb-6 bg-white/[0.02] border border-[var(--line)] rounded-xl p-4">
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
        {/* Title */}
        <textarea
          ref={titleRef}
          rows={1}
          aria-label="Article title"
          placeholder="Article title"
          value={title}
          onChange={handleTitleResize}
          className="w-full bg-transparent border-none outline-hidden font-display text-[clamp(28px,4vw,44px)] text-text-primary leading-[1.2] tracking-[-0.5px] mb-4 resize-none overflow-hidden placeholder:text-text-primary/20"
          style={{ height: "auto" }}
        />

        <div className="h-px bg-white/[0.07] mb-0" />

        {/* TipTap Toolbar — Sticky */}
        <div className="writer-tools" data-expanded={allTools} role="group" aria-label="Formatting">
          <div className="flex items-center gap-0.5 flex-wrap">
            <button
              data-primary=""
              title="Bold"
              onClick={() => editor?.chain().focus().toggleBold().run()}
              className={toolbarBtn(editor?.isActive("bold") ?? false)}
            >
              <Bold className="w-[14px] h-[14px]" />
            </button>
            <button
              data-primary=""
              title="Italic"
              onClick={() => editor?.chain().focus().toggleItalic().run()}
              className={toolbarBtn(editor?.isActive("italic") ?? false)}
            >
              <Italic className="w-[14px] h-[14px]" />
            </button>
            <button
              title="Underline"
              onClick={() => editor?.chain().focus().toggleUnderline().run()}
              className={toolbarBtn(editor?.isActive("underline") ?? false)}
            >
              <UnderlineIcon className="w-[14px] h-[14px]" />
            </button>
            <button
              title="Strikethrough"
              onClick={() => editor?.chain().focus().toggleStrike().run()}
              className={toolbarBtn(editor?.isActive("strike") ?? false)}
            >
              <Strikethrough className="w-[14px] h-[14px]" />
            </button>
            <button
              title="Code"
              onClick={() => editor?.chain().focus().toggleCode().run()}
              className={toolbarBtn(editor?.isActive("code") ?? false)}
            >
              <Code className="w-[14px] h-[14px]" />
            </button>

            <div className="w-px h-[22px] bg-white/[0.08] mx-1 shrink-0" />

            <button
              title="Heading 1"
              onClick={() => editor?.chain().focus().toggleHeading({ level: 1 }).run()}
              className={toolbarBtn(editor?.isActive("heading", { level: 1 }) ?? false)}
            >
              <Heading1 className="w-[14px] h-[14px]" />
            </button>
            <button
              data-primary=""
              title="Heading 2"
              onClick={() => editor?.chain().focus().toggleHeading({ level: 2 }).run()}
              className={toolbarBtn(editor?.isActive("heading", { level: 2 }) ?? false)}
            >
              <Heading2 className="w-[14px] h-[14px]" />
            </button>
            <button
              title="Heading 3"
              onClick={() => editor?.chain().focus().toggleHeading({ level: 3 }).run()}
              className={toolbarBtn(editor?.isActive("heading", { level: 3 }) ?? false)}
            >
              <Heading3 className="w-[14px] h-[14px]" />
            </button>

            <div className="w-px h-[22px] bg-white/[0.08] mx-1 shrink-0" />

            <button
              data-primary=""
              title="Bullet list"
              onClick={() => editor?.chain().focus().toggleBulletList().run()}
              className={toolbarBtn(editor?.isActive("bulletList") ?? false)}
            >
              <List className="w-[14px] h-[14px]" />
            </button>
            <button
              title="Numbered list"
              onClick={() => editor?.chain().focus().toggleOrderedList().run()}
              className={toolbarBtn(editor?.isActive("orderedList") ?? false)}
            >
              <ListOrdered className="w-[14px] h-[14px]" />
            </button>

            <div className="w-px h-[22px] bg-white/[0.08] mx-1 shrink-0" />

            <button
              title="Quote"
              onClick={() => editor?.chain().focus().toggleBlockquote().run()}
              className={toolbarBtn(editor?.isActive("blockquote") ?? false)}
            >
              <Quote className="w-[14px] h-[14px]" />
            </button>
            <button
              title="Horizontal rule"
              onClick={() => editor?.chain().focus().setHorizontalRule().run()}
              className={toolbarBtn(false)}
            >
              <Minus className="w-[14px] h-[14px]" />
            </button>

            <div className="w-px h-[22px] bg-white/[0.08] mx-1 shrink-0" />

            <button
              type="button"
              onClick={() => editor?.chain().focus().setTextAlign("left").run()}
              className={toolbarBtn(editor?.isActive({ textAlign: "left" }) ?? false)}
              title="Align Left"
            >
              <AlignLeft className="w-[14px] h-[14px]" />
            </button>
            <button
              type="button"
              onClick={() => editor?.chain().focus().setTextAlign("center").run()}
              className={toolbarBtn(editor?.isActive({ textAlign: "center" }) ?? false)}
              title="Align Center"
            >
              <AlignCenter className="w-[14px] h-[14px]" />
            </button>
            <button
              type="button"
              onClick={() => editor?.chain().focus().setTextAlign("right").run()}
              className={toolbarBtn(editor?.isActive({ textAlign: "right" }) ?? false)}
              title="Align Right"
            >
              <AlignRight className="w-[14px] h-[14px]" />
            </button>
            <button
              type="button"
              onClick={() => editor?.chain().focus().setTextAlign("justify").run()}
              className={toolbarBtn(editor?.isActive({ textAlign: "justify" }) ?? false)}
              title="Justify"
            >
              <AlignJustify className="w-[14px] h-[14px]" />
            </button>

            <div className="w-px h-[22px] bg-white/[0.08] mx-1 shrink-0" />

            {/* Link */}
            <div className="relative">
              <button
                title="Link"
                onClick={() => setShowLinkForm(!showLinkForm)}
                className={toolbarBtn(editor?.isActive("link") ?? false)}
              >
                <Link2 className="w-[14px] h-[14px]" />
              </button>
              {showLinkForm && (
                <div
                  className="link-editor absolute top-[calc(100%+4px)] left-0 flex items-center gap-2 p-1.5 bg-bg-surface-3 border border-[var(--line)] rounded-[10px] z-50 shadow-[0_8px_24px_rgba(0,0,0,0.4)]"
                  style={{ animation: "card-enter 0.15s ease both" }}
                >
                  <input
                    type="url"
                    aria-label="Link address"
                    placeholder="https://…"
                    value={linkUrl}
                    onChange={(e) => setLinkUrl(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && handleSetLink()}
                    className="w-[240px] h-8 bg-white/[0.06] border border-[var(--line)] rounded-[7px] px-2.5 text-text-primary text-[13px] outline-hidden"
                    autoFocus
                  />
                  <button
                    onClick={handleSetLink}
                    className="h-8 px-3 rounded-[7px] bg-brand text-white text-xs font-semibold"
                  >
                    Add
                  </button>
                </div>
              )}
            </div>

            <div className="w-px h-[22px] bg-white/[0.08] mx-1 shrink-0" />

            <button
              title="Undo"
              onClick={() => editor?.chain().focus().undo().run()}
              disabled={!editor?.can().undo()}
              className={`${toolbarBtn(false)} disabled:opacity-30 disabled:cursor-not-allowed`}
            >
              <Undo2 className="w-[14px] h-[14px]" />
            </button>
            <button
              title="Redo"
              onClick={() => editor?.chain().focus().redo().run()}
              disabled={!editor?.can().redo()}
              className={`${toolbarBtn(false)} disabled:opacity-30 disabled:cursor-not-allowed`}
            >
              <Redo2 className="w-[14px] h-[14px]" />
            </button>
            <button
              className="writer-more"
              data-primary=""
              type="button"
              aria-expanded={allTools}
              aria-label={allTools ? "Fewer formatting tools" : "More formatting tools"}
              onClick={() => setAllTools(!allTools)}
            >
              <MoreHorizontal size={20} />
            </button>
          </div>
        </div>

        {/* Editor Body */}
        <div className="text-text-primary relative">
          <EditorContent editor={editor} />
          {/* Mentions Dropdown */}
          {showMentions && mentionResults.length > 0 && (
            <div
              className="absolute z-[250] w-[240px] bg-bg-surface-2 border border-white/[0.1] rounded-xl shadow-[0_8px_32px_rgba(0,0,0,0.8)] overflow-hidden max-h-[160px] overflow-y-auto"
              style={{
                top: `${mentionPos.top}px`,
                left: `clamp(0px, ${mentionPos.left}px, max(0px, 100% - 240px))`,
              }}
            >
              {mentionResults.map((u) => (
                <div
                  key={u.id}
                  onMouseDown={(e) => {
                    // Prevent Tiptap from losing focus before onClick registers
                    e.preventDefault();
                  }}
                  onClick={() => handleMentionSelect(u.username)}
                  className="flex items-center gap-3 px-3 py-2 cursor-pointer hover:bg-white/[0.04] transition-colors border-b border-[var(--line)] last:border-0"
                >
                  <img
                    src={u.profilePicture || `https://api.dicebear.com/7.x/avataaars/svg?seed=${u.username}`}
                    alt=""
                    className="w-6 h-6 rounded-full object-cover shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-[12px] font-bold text-text-primary truncate">{u.displayName}</p>
                    <p className="text-[11px] text-text-muted truncate">@{u.username}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Status Bar */}
        <div className="flex items-center gap-4 py-2.5 mt-4 border-t border-[var(--line)] text-xs text-text-disabled">
          <span>
            Word count: <span className="text-text-muted font-medium">{wordCount}</span>
          </span>
          <span>
            Reading time: <span className="text-text-muted font-medium">~{readingTime} min</span>
          </span>
          <span className="ml-auto flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-success" />
            Auto-saved
          </span>
        </div>
      </div>
    </div>
  );
}

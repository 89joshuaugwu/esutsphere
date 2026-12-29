"use client";
import { SectionHead, Sheet } from "@/components/ui/Workspace";
import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { getAdminDocuments, getAdminPosts, getAdminFeeds, removeContent, toggleFeatured } from "@/lib/admin";
import { FileText, Search, Star, Trash2, Eye, Loader2, Download } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import toast from "react-hot-toast";

type Tab = "documents" | "posts" | "feed";

const CONTENT_TYPE_COLORS: Record<string, string> = {
  notes: "#5B52F2",
  past_questions: "#F59E0B",
  research: "#0F9996",
  assignment: "#10B981",
  seminar: "#EC4899",
  textbook: "#F97316",
  project: "#8B5CF6",
  handout: "#94A3B8",
};

export default function ContentPage() {
  const { user: admin } = useAuth();
  const tabParam = useSearchParams().get("tab");
  const tab: Tab = tabParam === "posts" || tabParam === "feed" ? tabParam : "documents";
  const router = useRouter();
  const [docs, setDocs] = useState<Record<string, unknown>[]>([]);
  const [posts, setPosts] = useState<Record<string, unknown>[]>([]);
  const [feeds, setFeeds] = useState<Record<string, unknown>[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [removeModal, setRemoveModal] = useState<{
    id: string;
    type: "document" | "post" | "feed";
    title: string;
  } | null>(null);
  const [removeReason, setRemoveReason] = useState("");
  const [confirmText, setConfirmText] = useState("");

  useEffect(() => {
    loadContent();
  }, []);

  async function loadContent() {
    setLoading(true);
    const [d, p, f] = await Promise.all([getAdminDocuments(), getAdminPosts(), getAdminFeeds()]);
    setDocs(d);
    setPosts(p);
    setFeeds(f);
    setLoading(false);
  }

  const items = tab === "documents" ? docs : tab === "posts" ? posts : feeds;
  const filtered = search
    ? items.filter((i: Record<string, unknown>) => {
        const titleText = (i.title || i.excerpt || "") as string;
        return titleText.toLowerCase().includes(search.toLowerCase());
      })
    : items;

  const handleRemove = async () => {
    if (!removeModal || !admin || confirmText !== "DELETE") return;
    try {
      await removeContent(removeModal.id, removeModal.type, admin.uid, admin.displayName, removeReason);
      toast.success("Content removed");
      setRemoveModal(null);
      setRemoveReason("");
      setConfirmText("");
      loadContent();
    } catch {
      toast.error("Failed to remove content");
    }
  };

  const handleToggleFeatured = async (id: string, type: "document" | "post", current: boolean) => {
    if (!admin) return;
    try {
      await toggleFeatured(id, type, !current, admin.uid, admin.displayName);
      toast.success(current ? "Unfeatured" : "Featured!");
      loadContent();
    } catch {
      toast.error("Failed to update");
    }
  };

  const formatDate = (ts: { seconds?: number }) => {
    if (!ts?.seconds) return "—";
    return new Date(ts.seconds * 1000).toLocaleDateString("en-NG", { month: "short", day: "numeric" });
  };

  return (
    <div style={{ animation: "card-enter 0.4s both" }}>
      <SectionHead title="Campus content" description="Review study materials, articles and feed posts." />
      <div className="ws-tabs">
        {(["documents", "posts", "feed"] as Tab[]).map((t) => (
          <button
            key={t}
            aria-pressed={tab === t}
            onClick={() => {
              setSearch("");
              router.replace(t === "documents" ? "/admin/content" : "/admin/content?tab=" + t, {
                scroll: false,
              });
            }}
          >
            {t === "documents"
              ? `Documents (${docs.length})`
              : t === "posts"
                ? `Articles (${posts.length})`
                : `Feed (${feeds.length})`}
          </button>
        ))}
      </div>
      {/* Search */}
      <div className="relative max-w-[360px] mb-5">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-disabled" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by title..."
          className="w-full h-[38px] pl-9 pr-3 rounded-[9px] bg-white/[0.05] border border-[var(--line)] text-[13px] text-text-primary placeholder:text-text-disabled focus:border-brand/50 outline-hidden transition-all"
        />
      </div>

      {/* Table */}
      <div className="ws-box overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="w-7 h-7 text-brand animate-spin" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <FileText className="w-10 h-10 text-text-disabled mb-3" />
            <p className="text-[15px] font-medium text-text-muted">No content found</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="rs-table w-full border-collapse min-w-[700px]">
              <thead>
                <tr style={{ background: "rgba(255,255,255,0.03)", borderBottom: "1px solid var(--line)" }}>
                  {[
                    "Title",
                    tab === "documents" ? "Type" : "Category",
                    "Author",
                    tab === "documents" ? "Downloads" : "Views",
                    "Date",
                    "Actions",
                  ].map((h) => (
                    <th
                      key={h}
                      className="p-3 text-left text-xs font-bold text-text-disabled uppercase tracking-[0.7px] whitespace-nowrap"
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map((item) => {
                  const id = item.id as string;
                  const title =
                    (item.title as string) || (item.excerpt as string)?.slice(0, 80) || "Untitled";
                  const type = tab === "documents" ? (item.contentType as string) : (item.category as string);
                  const author = (item.uploaderName || item.authorName) as string;
                  const count =
                    tab === "documents"
                      ? (item.downloadCount as number) || 0
                      : (item.viewCount as number) || 0;
                  const featured = item.isFeatured as boolean;

                  return (
                    <tr
                      key={id}
                      className="transition-colors hover:bg-white/[0.02]"
                      style={{ borderBottom: "1px solid var(--line)" }}
                    >
                      <td data-label="Title" className="p-3">
                        <div className="flex items-center gap-2.5">
                          {tab === "documents" && (
                            <div
                              className="w-2 h-2 rounded-full shrink-0"
                              style={{ background: CONTENT_TYPE_COLORS[type] || "#94A3B8" }}
                            />
                          )}
                          <Link
                            className="text-sm font-semibold text-brand-light hover:underline"
                            href={
                              tab === "documents"
                                ? "/library/" + id
                                : tab === "feed"
                                  ? "/feed#post-" + id
                                  : "/blog/" + (item.slug || id)
                            }
                          >
                            {title}
                          </Link>
                          {featured && <Star className="w-3 h-3 text-warning fill-warning shrink-0" />}
                        </div>
                      </td>
                      <td data-label="Type" className="p-3 text-[13px] text-text-muted capitalize">
                        {type?.replace(/_/g, " ") || "—"}
                      </td>
                      <td data-label="Author" className="p-3 text-[13px] text-text-secondary">
                        {author}
                      </td>
                      <td data-label="Activity" className="p-3 text-[13px] text-text-muted">
                        <span className="flex items-center gap-1">
                          {tab === "documents" ? (
                            <Download className="w-3 h-3" />
                          ) : (
                            <Eye className="w-3 h-3" />
                          )}
                          {count.toLocaleString()}
                        </span>
                      </td>
                      <td data-label="Date" className="p-3 text-[13px] text-text-muted whitespace-nowrap">
                        {formatDate(item.createdAt as { seconds?: number })}
                      </td>
                      <td data-label="Actions" className="p-3">
                        <div className="flex items-center gap-1.5">
                          {tab !== "feed" && (
                            <button
                              onClick={() =>
                                handleToggleFeatured(
                                  id,
                                  tab === "documents" ? "document" : "post",
                                  !!featured,
                                )
                              }
                              className={`h-7 px-2.5 rounded-[7px] text-xs font-semibold flex items-center gap-1 transition-all ${
                                featured
                                  ? "bg-warning/20 border border-warning/30 text-warning"
                                  : "bg-warning/10 border border-warning/20 text-warning hover:bg-warning/[0.18]"
                              }`}
                            >
                              <Star className="w-3 h-3" /> {featured ? "Unfeature" : "Feature"}
                            </button>
                          )}
                          <button
                            aria-label={"Remove " + title}
                            onClick={() => {
                              setRemoveReason("");
                              setConfirmText("");
                              setRemoveModal({
                                id,
                                type: tab === "documents" ? "document" : tab === "posts" ? "post" : "feed",
                                title,
                              });
                            }}
                            className="h-7 px-2.5 rounded-[7px] text-xs font-semibold flex items-center gap-1 transition-all bg-error/[0.08] border border-error/20 text-error hover:bg-error/[0.16]"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Remove Confirmation Modal */}
      {removeModal && (
        <Sheet label="Remove content" close={() => setRemoveModal(null)} compact>
          <p className="text-[14px] text-text-muted text-center leading-[22px] mb-4">
            {removeModal.type === "feed" ? "This will permanently delete" : "This will hide"}{" "}
            <strong className="text-text-primary">&quot;{removeModal.title}&quot;</strong> from all users.
          </p>

          <textarea
            value={removeReason}
            onChange={(e) => setRemoveReason(e.target.value)}
            placeholder="Reason for removal..."
            className="w-full h-20 px-3.5 py-2.5 mb-4 rounded-[10px] bg-white/[0.04] border border-[var(--line)] text-[14px] text-text-primary resize-none focus:border-error/50 outline-hidden transition-all"
          />

          <div
            className="p-3 rounded-[10px] mb-4"
            style={{ background: "rgba(239,68,68,0.05)", border: "1px solid rgba(239,68,68,0.15)" }}
          >
            <p className="text-[12px] text-text-muted mb-1.5">
              Type <code className="text-error font-bold bg-error/[0.12] rounded px-1.5 py-0.5">DELETE</code>{" "}
              to confirm
            </p>
            <input
              type="text"
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              className="w-full h-9 px-3 rounded-lg bg-white/[0.04] border border-[var(--line)] text-[14px] text-text-primary focus:border-error/50 outline-hidden"
            />
          </div>

          <div className="flex gap-3">
            <button
              onClick={() => setRemoveModal(null)}
              className="flex-1 h-11 rounded-[10px] text-[14px] font-semibold text-text-muted bg-white/[0.04] border border-[var(--line)] hover:bg-white/[0.08] transition-all"
            >
              Cancel
            </button>
            <button
              onClick={handleRemove}
              disabled={confirmText !== "DELETE"}
              className="flex-1 h-11 rounded-[10px] text-[14px] font-bold text-white bg-error disabled:bg-error/30 disabled:cursor-not-allowed hover:bg-red-600 transition-all"
            >
              Remove Content
            </button>
          </div>
        </Sheet>
      )}
    </div>
  );
}

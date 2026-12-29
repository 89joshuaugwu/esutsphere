"use client";
import { Sheet } from "@/components/ui/Workspace";
import { isContentVisible } from "@/lib/privacy";
import { Award, BookOpen, ChevronRight } from "lucide-react";
import UploadModal from "@/components/library/UploadModal";
import { useFCM } from "@/hooks/useFCM";
import type { Document as StudyDocument, Bookmark as SavedItem, Notification as Activity } from "@/types";
import { accountFetch } from "@/lib/api-client";

import { useState, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/hooks/useAuth";
import { useTheme, type Theme } from "@/hooks/useTheme";
import {
  Upload,
  Users,
  Download,
  Sparkles,
  PenSquare,
  User,
  BarChart3,
  Bookmark,
  Settings,
  Heart,
  Clock,
  Camera,
  Lock,
  Bell as BellIcon,
  Sun,
  Moon,
  Monitor,
  ShieldCheck,
  KeyRound,
  Link2,
  Mail,
} from "lucide-react";
import OtpModal from "@/components/auth/OtpModal";
import { doc, updateDoc, collection, query, where, orderBy, onSnapshot, limit } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { EmailAuthProvider, linkWithCredential } from "firebase/auth";
import { auth } from "@/lib/firebase";
import toast from "react-hot-toast";

function StatValue({ target }: { target: number }) {
  const duration = 950;
  const [count, setCount] = useState(0);
  useEffect(() => {
    const start = Date.now();
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timer = setInterval(() => {
      const elapsed = Date.now() - start;
      const progress = reduce ? 1 : Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setCount(Math.floor(eased * target));
      if (progress >= 1) clearInterval(timer);
    }, 16);
    return () => clearInterval(timer);
  }, [target, duration]);
  return <>{count.toLocaleString("en-NG")}</>;
}

type DashTab = "overview" | "uploads" | "bookmarks" | "settings";
type SettingsTab = "profile" | "account" | "notifications" | "socials";

function timeAgo(date: Date) {
  const seconds = Math.floor((new Date().getTime() - date.getTime()) / 1000);
  let interval = seconds / 31536000;
  if (interval > 1) return Math.floor(interval) + " years ago";
  interval = seconds / 2592000;
  if (interval > 1) return Math.floor(interval) + " months ago";
  interval = seconds / 86400;
  if (interval > 1) return Math.floor(interval) + " days ago";
  interval = seconds / 3600;
  if (interval > 1) return Math.floor(interval) + " hours ago";
  interval = seconds / 60;
  if (interval > 1) return Math.floor(interval) + " minutes ago";
  return Math.floor(seconds) + " seconds ago";
}

function DashboardUploadsTab({ userId }: { userId?: string }) {
  const [uploads, setUploads] = useState<StudyDocument[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!userId) return;
    const q = query(
      collection(db, "documents"),
      where("uploaderId", "==", userId),
      orderBy("createdAt", "desc"),
    );
    const unsub = onSnapshot(q, (snap) => {
      setUploads(snap.docs.map((d) => ({ ...d.data(), id: d.id }) as StudyDocument));
      setLoading(false);
    });
    return () => unsub();
  }, [userId]);

  if (loading) return <div className="py-20 text-center text-text-muted">Loading your uploads...</div>;

  return (
    <div style={{ animation: "card-enter 0.4s both" }}>
      <div className="flex items-center justify-between mb-5">
        <p className="text-sm text-text-muted">
          You have <span className="text-text-primary font-semibold">{uploads.length}</span> uploads
        </p>
      </div>
      {uploads.length === 0 ? (
        <div className="p-8 text-center bg-bg-surface-1 border border-[var(--line)] rounded-2xl">
          <Upload className="w-10 h-10 text-text-disabled mx-auto mb-3" />
          <p className="text-text-muted mb-4">You haven’t uploaded any documents yet.</p>
          <Link
            href="/library"
            className="px-4 py-2 bg-brand/10 text-brand-light border border-brand/20 rounded-full text-sm font-semibold hover:bg-brand/20 transition-all"
          >
            Upload Now
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {uploads.map((doc) => (
            <div
              key={doc.id}
              className="bg-bg-surface-1 border border-[var(--line)] rounded-2xl p-5 relative group hover:border-[var(--line)] transition-all"
            >
              <span className="text-xs font-semibold uppercase tracking-[0.5px] text-brand-light">
                {doc.contentType}
              </span>
              <Link href={`/library/${doc.id}`}>
                <h3 className="text-[15px] font-bold text-text-primary mt-2 mb-3 leading-snug">
                  {doc.title}
                </h3>
              </Link>
              <div className="flex items-center gap-3 text-xs text-text-muted">
                <span className="flex items-center gap-1">
                  <Download className="w-3 h-3" /> {(doc.downloadCount || 0).toLocaleString()}
                </span>
                <span className="flex items-center gap-1">
                  <Heart className="w-3 h-3" /> {doc.likesCount || 0}
                </span>
                <span className="ml-auto flex items-center gap-1">
                  <Clock className="w-3 h-3" /> {doc.createdAt ? timeAgo(doc.createdAt.toDate()) : "recently"}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function DashboardBookmarksTab({ userId }: { userId?: string }) {
  const [bookmarks, setBookmarks] = useState<SavedItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!userId) return;
    const q = query(collection(db, "bookmarks"), where("userId", "==", userId), orderBy("createdAt", "desc"));
    const unsub = onSnapshot(q, (snap) => {
      setBookmarks(snap.docs.map((d) => ({ ...d.data(), id: d.id }) as SavedItem));
      setLoading(false);
    });
    return () => unsub();
  }, [userId]);

  if (loading) return <div className="py-20 text-center text-text-muted">Loading bookmarks...</div>;

  return (
    <section className="ws-box overflow-hidden">
      <h2 className="box-heading">
        <Bookmark size={19} /> Saved items ({bookmarks.length})
      </h2>
      {bookmarks.length === 0 ? (
        <div className="p-6 text-text-muted">Bookmark an article, post or resource to find it here.</div>
      ) : (
        bookmarks.map((item) => <SavedRow key={item.id} item={item} />)
      )}
      <Link className="ws-row" href="/library">
        <BookOpen size={19} />
        Find revision guides in the library <ChevronRight size={17} />
      </Link>
    </section>
  );
}

function SavedRow({ item }: { item: SavedItem & { source?: string } }) {
  const { user } = useAuth();
  const [entry, setEntry] = useState<{ label: string; href: string } | null>();
  useEffect(() => {
    let alive = true;
    async function find() {
      const { getDoc } = await import("firebase/firestore");
      const tables =
        item.targetType === "document"
          ? ["documents"]
          : item.source === "feed"
            ? ["feed"]
            : ["posts", "feed"];
      for (const table of tables) {
        try {
          const snap = await getDoc(doc(db, table, item.targetId));
          const val = snap.data();
          if (!val) continue;
          if (!alive) return;
          if (val.isApproved === false || val.isPublished === false || !isContentVisible(val, user)) break;
          const label = val.title || val.excerpt || val.content?.slice(0, 100) || "Saved item";
          const id = encodeURIComponent(item.targetId);
          setEntry({
            label,
            href:
              table === "documents"
                ? "/library/" + id
                : table === "posts"
                  ? "/blog/" + encodeURIComponent(val.slug || item.targetId)
                  : "/feed#post-" + id,
          });
          return;
        } catch {
          continue;
        }
      }
      if (alive) setEntry(null);
    }
    void find();
    return () => {
      alive = false;
    };
  }, [item, user]);
  if (!entry)
    return (
      <p className="ws-row text-text-muted">
        {entry === null ? "This saved item is no longer available." : "Finding saved item…"}
      </p>
    );
  return (
    <Link href={entry.href} className="ws-row">
      <Bookmark size={18} />
      <div>
        <strong>{entry.label}</strong>
        <small>
          {entry.href.startsWith("/library")
            ? "Library"
            : entry.href.startsWith("/blog")
              ? "Campus blog"
              : "Campus feed"}
        </small>
      </div>
      <ChevronRight size={16} />
    </Link>
  );
}

function DashboardOverviewTab({ userId }: { userId?: string }) {
  const { user } = useAuth();
  const [activities, setActivities] = useState<(Activity & { title?: string })[]>([]);

  useEffect(() => {
    if (!userId) return;
    const q = query(
      collection(db, "notifications"),
      where("recipientId", "==", userId),
      orderBy("createdAt", "desc"),
      limit(5),
    );
    const unsub = onSnapshot(q, (snap) => {
      setActivities(snap.docs.map((d) => ({ ...d.data(), id: d.id }) as Activity & { title?: string }));
    });
    return () => unsub();
  }, [userId]);

  return (
    <div className="dashboard-grid">
      <section className="ws-box">
        <h2 className="box-heading">
          <BellIcon size={18} />
          Recent activity<Link href="/notifications">All alerts</Link>
        </h2>
        {!activities.length ? (
          <p className="p-6 text-sm text-text-muted">
            Your mentions, new followers and replies will appear here.
          </p>
        ) : (
          activities.map((a) => (
            <Link key={a.id} href="/notifications" className="ws-row">
              <BellIcon size={17} />
              <div>
                {a.message || a.title}
                <small>{a.createdAt ? timeAgo(a.createdAt.toDate()) : "Just now"}</small>
              </div>
            </Link>
          ))
        )}
      </section>
      <section className="ws-box">
        <h2 className="box-heading">
          <Award size={19} />
          Achievements
        </h2>
        <div className="p-5 flex items-center gap-4">
          <img width="68" height="68" alt="" src="/images/explore.webp" />
          <div>
            <strong>
              {user?.badges?.length || 0} {user?.badges?.length === 1 ? "badge" : "badges"} earned
            </strong>
            <p className="text-sm text-text-muted">Keep contributing to your class.</p>
          </div>
        </div>
        {user?.badges?.map((b) => (
          <div key={b} className="ws-row capitalize">
            <Award size={18} />
            {b.replaceAll("_", " ")}
          </div>
        ))}
        <Link className="ws-row" href={"/profile/" + user?.username}>
          <User size={17} />
          View profile
          <ChevronRight className="ml-auto" size={16} />
        </Link>
      </section>
    </div>
  );
}

export default function DashboardPage() {
  const searchParams = useSearchParams();
  const choice = searchParams.get("tab");
  const activeTab: DashTab =
    choice === "settings" || choice === "uploads" || choice === "bookmarks" ? choice : "overview";
  const [adding, setAdding] = useState(false);
  const [settingsTab, setSettingsTab] = useState<SettingsTab>("profile");
  const { user, refreshUser } = useAuth();
  const { theme, setTheme } = useTheme();
  // 2FA state
  const twoFaEmail = !!user?.twoFactorEnabled && !!user.twoFactorMethods?.includes("email");
  const twoFaGoogle = !!user?.twoFactorEnabled && !!user.twoFactorMethods?.includes("google");
  const [showLinkPasswordOtp, setShowLinkPasswordOtp] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [linkingPassword, setLinkingPassword] = useState(false);
  const [showMfaModal, setShowMfaModal] = useState(false);
  const [mfaTarget, setMfaTarget] = useState<"email" | "google" | null>(null);

  // Loading states
  const [savingProfile, setSavingProfile] = useState(false);

  const [dynStats, setDynStats] = useState({
    uploadsCount: 0,
    followersCount: 0,
    subscribersCount: 0,
  });

  const accountId = user?.uid;
  useEffect(() => {
    if (!accountId) return;
    const uid = accountId;
    async function fetchCounts() {
      try {
        const { getCountFromServer, query, collection, where } = await import("firebase/firestore");
        const uploadsQ = query(collection(db, "documents"), where("uploaderId", "==", uid));
        const followersQ = query(collection(db, "follows"), where("followingId", "==", uid));
        const subscribersQ = query(collection(db, "subscriptions"), where("targetId", "==", uid));

        const [uploadsSnap, followersSnap, subscribersSnap] = await Promise.all([
          getCountFromServer(uploadsQ),
          getCountFromServer(followersQ),
          getCountFromServer(subscribersQ),
        ]);

        setDynStats({
          uploadsCount: uploadsSnap.data().count,
          followersCount: followersSnap.data().count,
          subscribersCount: subscribersSnap.data().count,
        });

        // Dynamic points and badges sync
        import("@/lib/gamification").then(async ({ recalculateUserPointsAndBadges }) => {
          await recalculateUserPointsAndBadges(uid);
          refreshUser();
        });
      } catch (err) {
        console.error("Error fetching dashboard statistics:", err);
      }
    }
    fetchCounts();
  }, [accountId, refreshUser]);

  const stats = [
    { icon: Upload, label: "Uploads", value: dynStats.uploadsCount },
    { icon: Users, label: "Followers", value: dynStats.followersCount },
    { icon: BellIcon, label: "Subscribers", value: dynStats.subscribersCount },
    { icon: Download, label: "Downloads", value: user?.totalDownloads || 0 },
    { icon: Sparkles, label: "Points", value: user?.points || 0 },
  ];

  const dashTabs: { id: DashTab; label: string; icon: React.ElementType }[] = [
    { id: "overview", label: "Overview", icon: BarChart3 },
    { id: "uploads", label: "My Uploads", icon: Upload },
    { id: "bookmarks", label: "Bookmarks", icon: Bookmark },
    { id: "settings", label: "Settings", icon: Settings },
  ];

  const avatarUrl =
    user?.profilePicture || `https://api.dicebear.com/7.x/avataaars/svg?seed=${user?.username || "anon"}`;

  return (
    <>
      <div className="dash-page">
        <div className="dash-welcome">
          <div>
            <p>
              {user?.department || "My dashboard"}
              {user?.currentLevel && " · " + user.currentLevel}
            </p>
            <h1>Welcome back, {user?.displayName?.split(" ")[0] || "there"}</h1>
            <div className="flex gap-2 flex-wrap">
              <button
                className="ws-btn"
                onClick={() => setAdding(true)}
                disabled={user?.approvalStatus !== "approved"}
              >
                <Upload size={16} />
                Upload
              </button>
              <Link href="/blog/write" className="ws-btn soft">
                <PenSquare size={16} />
                Write an article
              </Link>
            </div>
          </div>
          <img width={160} height={160} src="/images/library.webp" alt="" />
        </div>
        {adding && <UploadModal isOpen onClose={() => setAdding(false)} />}
        <div className="metrics">
          {stats.map((s) => (
            <div className="ws-box" key={s.label}>
              <s.icon size={19} />
              <strong>
                <StatValue target={s.value} />
              </strong>
              <span>{s.label}</span>
            </div>
          ))}
        </div>
        <nav className="ws-tabs" aria-label="My dashboard">
          {dashTabs.map((tab) => (
            <Link
              key={tab.id}
              scroll={false}
              aria-current={activeTab === tab.id ? "page" : undefined}
              href={tab.id === "overview" ? "/dashboard" : "/dashboard?tab=" + tab.id}
            >
              <tab.icon />
              {tab.label}
            </Link>
          ))}
        </nav>

        {/* ── OVERVIEW ─────────────────────────────────────── */}
        {activeTab === "overview" && <DashboardOverviewTab userId={user?.uid} />}

        {/* ── MY UPLOADS ───────────────────────────────────── */}
        {activeTab === "uploads" && <DashboardUploadsTab userId={user?.uid} />}

        {/* ── BOOKMARKS ────────────────────────────────────── */}
        {activeTab === "bookmarks" && <DashboardBookmarksTab userId={user?.uid} />}

        {/* ── SETTINGS ─────────────────────────────────────── */}
        {activeTab === "settings" && (
          <div className="settings-grid">
            <div className="ws-tabs">
              {[
                { id: "profile" as SettingsTab, label: "Profile", icon: User },
                { id: "account" as SettingsTab, label: "Account", icon: Lock },
                { id: "socials" as SettingsTab, label: "Social Links", icon: Link2 },
                { id: "notifications" as SettingsTab, label: "Notifications", icon: BellIcon },
              ].map((t) => (
                <button
                  key={t.id}
                  aria-pressed={settingsTab === t.id}
                  onClick={() => setSettingsTab(t.id)}
                  className={`flex items-center gap-[7px] px-5 py-[9px] rounded-lg text-[13px] font-semibold transition-all ${
                    settingsTab === t.id
                      ? "bg-brand/[0.18] text-brand-light"
                      : "text-text-muted hover:text-text-secondary"
                  }`}
                >
                  <t.icon className="w-3.5 h-3.5" /> {t.label}
                </button>
              ))}
            </div>

            <div className="settings-fields">
              {/* Profile Settings */}
              {settingsTab === "profile" && (
                <div className="space-y-5">
                  <div className="bg-bg-surface-1 border border-[var(--line)] rounded-2xl overflow-hidden">
                    <div className="px-[22px] py-[18px] border-b border-[var(--line)] text-[15px] font-bold text-text-primary">
                      Profile Information
                    </div>
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        if (!user) return;
                        try {
                          setSavingProfile(true);
                          const fd = new FormData(e.currentTarget);
                          const displayName = fd.get("displayName") as string;
                          const bio = fd.get("bio") as string;
                          await updateDoc(doc(db, "users", user.uid), { displayName, bio });
                          toast.success("Profile updated");
                          refreshUser();
                        } catch (err: unknown) {
                          toast.error(
                            "Failed to save: " + (err instanceof Error ? err.message : "Please try again."),
                          );
                        } finally {
                          setSavingProfile(false);
                        }
                      }}
                      className="p-[22px] space-y-5"
                    >
                      {/* Profile Photo */}
                      <div className="flex flex-wrap items-center gap-4 md:gap-5 pb-5 border-b border-[var(--line)]">
                        <img
                          src={avatarUrl}
                          alt=""
                          className="w-16 h-16 md:w-20 md:h-20 rounded-full object-cover border-[3px] border-brand/30 shrink-0"
                        />
                        <div className="flex flex-col gap-2">
                          <input
                            type="file"
                            id="avatar-photo-input"
                            className="hidden"
                            accept="image/*"
                            onChange={async (e) => {
                              const file = e.target.files?.[0];
                              if (!file || !user) return;
                              try {
                                toast.loading("Uploading avatar...", { id: "avatar-upload" });
                                const fd = new FormData();
                                fd.append("file", file);
                                const res = await accountFetch("/api/upload", { method: "POST", body: fd });
                                const data = await res.json();
                                if (!res.ok) throw new Error(data.error);
                                await updateDoc(doc(db, "users", user.uid), { profilePicture: data.url });
                                toast.success("Avatar updated", { id: "avatar-upload" });
                                refreshUser();
                              } catch (err: unknown) {
                                toast.error(
                                  "Upload failed: " +
                                    (err instanceof Error ? err.message : "Please try again."),
                                  { id: "avatar-upload" },
                                );
                              }
                            }}
                          />
                          <button
                            type="button"
                            onClick={() => document.getElementById("avatar-photo-input")?.click()}
                            className="h-[34px] px-3.5 rounded-lg bg-brand/[0.12] border border-brand/30 text-brand-light text-[13px] font-semibold hover:bg-brand/[0.22] transition-all flex items-center gap-1.5"
                          >
                            <Camera className="w-3.5 h-3.5" /> Change Photo
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              if (!user) return;
                              await updateDoc(doc(db, "users", user.uid), { profilePicture: "" });
                              refreshUser();
                            }}
                            className="h-[34px] px-3.5 rounded-lg bg-transparent border border-error/25 text-error text-[13px] font-medium hover:bg-error/10 transition-all text-left"
                          >
                            Remove
                          </button>
                        </div>
                      </div>

                      {/* Cover Photo */}
                      <div className="pb-5 border-b border-[var(--line)]">
                        <label className="text-[13px] font-medium text-text-secondary block mb-2.5">
                          Cover Photo
                        </label>
                        <input
                          type="file"
                          id="cover-photo-input"
                          className="hidden"
                          accept="image/*"
                          onChange={async (e) => {
                            const file = e.target.files?.[0];
                            if (!file || !user) return;
                            try {
                              toast.loading("Uploading cover...", { id: "cover-upload" });
                              const fd = new FormData();
                              fd.append("file", file);
                              const res = await accountFetch("/api/upload", { method: "POST", body: fd });
                              const data = await res.json();
                              if (!res.ok) throw new Error(data.error);
                              await updateDoc(doc(db, "users", user.uid), { coverPhoto: data.url });
                              toast.success("Cover updated", { id: "cover-upload" });
                              refreshUser();
                            } catch (err: unknown) {
                              toast.error(
                                "Upload failed: " +
                                  (err instanceof Error ? err.message : "Please try again."),
                                { id: "cover-upload" },
                              );
                            }
                          }}
                        />
                        <div
                          className="w-full h-[120px] md:h-[180px] rounded-xl border-2 border-dashed border-white/[0.1] bg-white/[0.02] relative overflow-hidden group cursor-pointer hover:border-brand/30 transition-all"
                          onClick={() => document.getElementById("cover-photo-input")?.click()}
                        >
                          {user?.coverPhoto ? (
                            <>
                              <img
                                src={user.coverPhoto}
                                alt="Cover"
                                className="absolute inset-0 w-full h-full object-cover"
                              />
                              <div className="absolute inset-0 bg-black/40 flex items-center justify-center gap-3 opacity-0 group-hover:opacity-100 transition-opacity">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    document.getElementById("cover-photo-input")?.click();
                                  }}
                                  className="h-8 px-3.5 rounded-lg bg-white/15 text-text-primary text-[12px] font-semibold hover:bg-white/25 transition-all"
                                >
                                  Change
                                </button>
                                <button
                                  type="button"
                                  onClick={async (e) => {
                                    e.stopPropagation();
                                    if (!user) return;
                                    await updateDoc(doc(db, "users", user.uid), { coverPhoto: "" });
                                    refreshUser();
                                  }}
                                  className="h-8 px-3.5 rounded-lg bg-error/15 border border-error/30 text-error text-[12px] font-semibold hover:bg-error/25 transition-all"
                                >
                                  Remove
                                </button>
                              </div>
                            </>
                          ) : (
                            <>
                              <div className="flex flex-col items-center justify-center h-full gap-1.5 relative z-10 group-hover:opacity-0 transition-opacity">
                                <Camera className="w-5 h-5 text-text-disabled" />
                                <span className="text-[12px] text-text-disabled">
                                  Click to upload cover photo
                                </span>
                              </div>
                              <div className="absolute inset-0 bg-black/40 flex items-center justify-center gap-3 opacity-0 group-hover:opacity-100 transition-opacity z-20">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    document.getElementById("cover-photo-input")?.click();
                                  }}
                                  className="h-8 px-3.5 rounded-lg bg-white/15 text-text-primary text-[12px] font-semibold hover:bg-white/25 transition-all"
                                >
                                  Upload Cover
                                </button>
                              </div>
                            </>
                          )}
                        </div>
                      </div>

                      {/* Editable Fields */}
                      <div className="flex flex-col gap-1.5">
                        <label className="text-[13px] font-medium text-text-secondary">Display Name</label>
                        <input
                          type="text"
                          aria-label="Display name"
                          required
                          maxLength={70}
                          name="displayName"
                          defaultValue={user?.displayName || ""}
                          className="h-11 bg-white/[0.04] border border-[var(--line)] rounded-[10px] px-3.5 text-text-primary text-sm outline-hidden focus:border-brand focus:shadow-[0_0_0_3px_rgba(91,82,242,0.12)] transition-all"
                        />
                      </div>
                      {/* Read-only: Username */}
                      <div className="flex flex-col gap-1.5">
                        <label className="text-[13px] font-medium text-text-secondary">Username</label>
                        <div className="h-11 bg-white/[0.02] border border-[var(--line)] rounded-[10px] px-3.5 flex items-center text-sm text-text-disabled">
                          @{user?.username || ""}
                          <Lock className="w-3.5 h-3.5 ml-auto" />
                        </div>
                      </div>
                      <div className="flex flex-col gap-1.5">
                        <label className="text-[13px] font-medium text-text-secondary">Bio</label>
                        <textarea
                          aria-label="Your bio"
                          name="bio"
                          defaultValue={user?.bio || ""}
                          maxLength={160}
                          rows={3}
                          className="bg-white/[0.04] border border-[var(--line)] rounded-[10px] p-3.5 text-text-primary text-sm outline-hidden focus:border-brand focus:shadow-[0_0_0_3px_rgba(91,82,242,0.12)] transition-all resize-none"
                        />
                      </div>
                      {/* Read-only fields */}
                      {[
                        { label: "Department", value: user?.department || "N/A" },
                        { label: "Level", value: user?.currentLevel || "N/A" },
                      ].map((f, i) => (
                        <div key={i} className="flex flex-col gap-1.5">
                          <label className="text-[13px] font-medium text-text-secondary">{f.label}</label>
                          <div className="h-11 bg-white/[0.02] border border-[var(--line)] rounded-[10px] px-3.5 flex items-center text-sm text-text-disabled">
                            {f.value}
                            <Lock className="w-3.5 h-3.5 ml-auto text-text-disabled" />
                          </div>
                        </div>
                      ))}
                      <button
                        type="submit"
                        disabled={savingProfile}
                        className="h-[42px] px-[22px] rounded-[10px] bg-brand text-white text-sm font-bold shadow-[0_4px_14px_rgba(91,82,242,0.35)] hover:-translate-y-px hover:shadow-[0_6px_20px_rgba(91,82,242,0.5)] transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {savingProfile ? "Saving..." : "Save Changes"}
                      </button>
                    </form>
                  </div>
                </div>
              )}

              {/* Account Settings */}
              {settingsTab === "account" && (
                <div className="space-y-5">
                  {/* Theme Toggle */}
                  <div className="bg-bg-surface-1 border border-[var(--line)] rounded-2xl overflow-hidden">
                    <div className="px-[22px] py-[18px] border-b border-[var(--line)] text-[15px] font-bold text-text-primary">
                      Appearance
                    </div>
                    <div className="p-[22px]">
                      <label className="text-[13px] font-medium text-text-secondary block mb-3">Theme</label>
                      <div className="flex gap-2">
                        {[
                          { id: "dark" as Theme, label: "Dark", icon: Moon, desc: "Dark background" },
                          { id: "light" as Theme, label: "Light", icon: Sun, desc: "Light background" },
                          { id: "system" as Theme, label: "System", icon: Monitor, desc: "Match device" },
                        ].map((opt) => {
                          const Icon = opt.icon;
                          const isActive = theme === opt.id;
                          return (
                            <button
                              key={opt.id}
                              onClick={() => setTheme(opt.id)}
                              className={`flex-1 flex flex-col items-center gap-2 py-4 rounded-xl border transition-all duration-200 ${
                                isActive
                                  ? "bg-brand/[0.14] border-brand/40 text-brand-light shadow-[0_0_16px_rgba(91,82,242,0.15)]"
                                  : "bg-white/[0.02] border-[var(--line)] text-text-muted hover:bg-white/[0.05] hover:text-text-secondary"
                              }`}
                            >
                              <Icon className={`w-5 h-5 ${isActive ? "text-brand-light" : ""}`} />
                              <span className="text-[13px] font-semibold">{opt.label}</span>
                              <span className="text-[11px] text-text-disabled">{opt.desc}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Account Info */}
                  <div className="bg-bg-surface-1 border border-[var(--line)] rounded-2xl overflow-hidden">
                    <div className="px-[22px] py-[18px] border-b border-[var(--line)] text-[15px] font-bold text-text-primary">
                      Account
                    </div>
                    <div className="p-[22px] space-y-5">
                      <div className="flex flex-col gap-1.5">
                        <label className="text-[13px] font-medium text-text-secondary">Email Address</label>
                        <div className="h-11 bg-white/[0.02] border border-[var(--line)] rounded-[10px] px-3.5 flex items-center text-sm text-text-disabled">
                          {user?.email || "Not set"}
                          <Lock className="w-3.5 h-3.5 ml-auto" />
                        </div>
                      </div>
                    </div>
                  </div>
                  <div className="ws-box p-5">
                    <h3>Close your account</h3>
                    <p className="text-sm text-text-muted my-3">
                      Contact support to request account deletion. They’ll confirm your identity before
                      removing your data.
                    </p>
                    <Link href="/contact" className="ws-btn soft">
                      Contact support
                    </Link>
                  </div>
                  {/* ── TWO-FACTOR AUTHENTICATION ── */}
                  <div className="bg-bg-surface-1 border border-[var(--line)] rounded-2xl overflow-hidden">
                    <div className="px-[22px] py-[18px] border-b border-[var(--line)] flex items-center gap-2.5">
                      <ShieldCheck className="w-[18px] h-[18px] text-brand-light" />
                      <span className="text-[15px] font-bold text-text-primary">
                        Two-Factor Authentication
                      </span>
                    </div>
                    <div className="p-[22px] space-y-4">
                      <p className="text-[13px] text-text-muted leading-5">
                        Add an extra layer of security by requiring a one-time code sent to your email each
                        time you log in.
                      </p>

                      {/* 2FA for email/password login */}
                      <div className="flex items-center justify-between py-3.5 border-b border-[var(--line)]">
                        <div className="flex-1 mr-4">
                          <p className="text-sm font-semibold text-text-primary mb-0.5 flex items-center gap-2">
                            <Mail className="w-3.5 h-3.5 text-brand-light" /> Email & Password Login
                          </p>
                          <p className="text-xs text-text-muted">
                            Require OTP verification on every email/password login
                          </p>
                        </div>
                        <label className="relative w-12 h-[26px] shrink-0">
                          <input
                            type="checkbox"
                            aria-label="Email login verification"
                            checked={twoFaEmail}
                            onChange={async (e) => {
                              const enabled = e.target.checked;
                              if (enabled) {
                                setMfaTarget("email");
                                setShowMfaModal(true);
                              } else {
                                if (!user) return;
                                const methods = twoFaGoogle ? ["google"] : [];
                                await updateDoc(doc(db, "users", user.uid), {
                                  twoFactorEnabled: methods.length > 0,
                                  twoFactorMethods: methods,
                                });
                                toast.success("2FA disabled for email login");
                              }
                            }}
                            className="sr-only peer"
                          />
                          <span className="absolute inset-0 cursor-pointer rounded-full bg-white/10 peer-checked:bg-brand transition-[background] duration-200" />
                          <span
                            className="absolute w-5 h-5 rounded-full bg-white left-[3px] top-[3px] shadow-[0_2px_6px_rgba(0,0,0,0.3)] transition-transform duration-200 peer-checked:translate-x-[22px]"
                            style={{ transitionTimingFunction: "cubic-bezier(0.34,1.56,0.64,1)" }}
                          />
                        </label>
                      </div>

                      {/* 2FA for Google login */}
                      <div className="flex items-center justify-between py-3.5 border-b border-[var(--line)]">
                        <div className="flex-1 mr-4">
                          <p className="text-sm font-semibold text-text-primary mb-0.5 flex items-center gap-2">
                            <svg viewBox="0 0 24 24" className="w-3.5 h-3.5">
                              <path
                                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                                fill="#4285F4"
                              />
                              <path
                                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                                fill="#34A853"
                              />
                              <path
                                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                                fill="#FBBC05"
                              />
                              <path
                                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                                fill="#EA4335"
                              />
                            </svg>
                            Google Login
                          </p>
                          <p className="text-xs text-text-muted">
                            Require OTP verification on Google sign-in
                          </p>
                        </div>
                        <label className="relative w-12 h-[26px] shrink-0">
                          <input
                            type="checkbox"
                            aria-label="Google login verification"
                            checked={twoFaGoogle}
                            onChange={async (e) => {
                              const enabled = e.target.checked;
                              if (enabled) {
                                setMfaTarget("google");
                                setShowMfaModal(true);
                              } else {
                                if (!user) return;
                                const methods = twoFaEmail ? ["email"] : [];
                                await updateDoc(doc(db, "users", user.uid), {
                                  twoFactorEnabled: methods.length > 0,
                                  twoFactorMethods: methods,
                                });
                                toast.success("2FA disabled for Google login");
                              }
                            }}
                            className="sr-only peer"
                          />
                          <span className="absolute inset-0 cursor-pointer rounded-full bg-white/10 peer-checked:bg-brand transition-[background] duration-200" />
                          <span
                            className="absolute w-5 h-5 rounded-full bg-white left-[3px] top-[3px] shadow-[0_2px_6px_rgba(0,0,0,0.3)] transition-transform duration-200 peer-checked:translate-x-[22px]"
                            style={{ transitionTimingFunction: "cubic-bezier(0.34,1.56,0.64,1)" }}
                          />
                        </label>
                      </div>

                      {/* Add Password (Google-only users) */}
                      {auth.currentUser?.providerData?.every((p) => p.providerId === "google.com") && (
                        <div className="pt-2">
                          <div className="flex items-center gap-2 mb-2">
                            <Link2 className="w-3.5 h-3.5 text-cyan" />
                            <span className="text-sm font-semibold text-text-primary">
                              Add Password Login
                            </span>
                          </div>
                          <p className="text-xs text-text-muted mb-3">
                            You signed up with Google. Add a password so you can also log in with email &
                            password.
                          </p>
                          <button
                            onClick={() => setShowLinkPasswordOtp(true)}
                            className="h-9 px-4 rounded-lg bg-cyan/10 border border-cyan/25 text-cyan text-[13px] font-semibold hover:bg-cyan/[0.18] transition-all flex items-center gap-1.5"
                          >
                            <KeyRound className="w-3.5 h-3.5" /> Add Password
                          </button>
                          <OtpModal
                            isOpen={showLinkPasswordOtp}
                            onClose={() => setShowLinkPasswordOtp(false)}
                            onVerified={async () => {
                              setShowLinkPasswordOtp(false);
                              setShowNewPassword(true);
                            }}
                            email={user?.email || ""}
                            purpose="link_password"
                            title="Verify Your Email"
                            description="Enter the code sent to"
                          />
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Social Links Settings */}
              {settingsTab === "socials" && (
                <div className="space-y-5">
                  <div className="bg-bg-surface-1 border border-[var(--line)] rounded-2xl overflow-hidden">
                    <div className="px-[22px] py-[18px] border-b border-[var(--line)] flex items-center justify-between">
                      <span className="text-[15px] font-bold text-text-primary">Social Profiles</span>
                      <span className="text-xs text-text-muted bg-white/[0.04] px-2.5 py-1 rounded-full border border-[var(--line)]">
                        Shown on your profile
                      </span>
                    </div>
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        if (!user) return;
                        try {
                          const fd = new FormData(e.currentTarget);
                          const socials = {
                            whatsapp: (fd.get("whatsapp") as string) || "",
                            twitter: (fd.get("twitter") as string) || "",
                            facebook: (fd.get("facebook") as string) || "",
                            telegram: (fd.get("telegram") as string) || "",
                            instagram: (fd.get("instagram") as string) || "",
                            email: (fd.get("email") as string) || "",
                          };
                          await updateDoc(doc(db, "users", user.uid), { socials });
                          toast.success("Social links updated");
                          refreshUser();
                        } catch (err: unknown) {
                          toast.error(
                            "Failed to save: " + (err instanceof Error ? err.message : "Please try again."),
                          );
                        }
                      }}
                      className="p-[22px] space-y-4"
                    >
                      {/* Input Group Template */}
                      {[
                        {
                          id: "whatsapp",
                          label: "WhatsApp Number",
                          icon: "💬",
                          placeholder: "e.g. +234800000000",
                        },
                        {
                          id: "twitter",
                          label: "X (Twitter) Username",
                          icon: "🐦",
                          placeholder: "e.g. acadesphere",
                        },
                        {
                          id: "facebook",
                          label: "Facebook Profile Link",
                          icon: "📘",
                          placeholder: "e.g. https://facebook.com/yourname",
                        },
                        {
                          id: "telegram",
                          label: "Telegram Username",
                          icon: "✈️",
                          placeholder: "e.g. yourname",
                        },
                        {
                          id: "instagram",
                          label: "Instagram Username",
                          icon: "📸",
                          placeholder: "e.g. yourname",
                        },
                        {
                          id: "email",
                          label: "Public Contact Email",
                          icon: "✉️",
                          placeholder: "e.g. hello@example.com",
                        },
                      ].map((platform) => (
                        <div key={platform.id}>
                          <label className="text-[13px] font-medium text-text-secondary block mb-2">
                            {platform.icon} {platform.label}
                          </label>
                          <input
                            aria-label={platform.label}
                            name={platform.id}
                            type="text"
                            defaultValue={user?.socials?.[platform.id as keyof typeof user.socials] || ""}
                            placeholder={platform.placeholder}
                            className="w-full h-11 bg-white/[0.03] border border-[var(--line)] rounded-xl px-4 text-[14px] text-text-primary focus:border-brand/50 focus:bg-white/[0.05] transition-all outline-none"
                          />
                        </div>
                      ))}

                      <div className="pt-4 border-t border-[var(--line)] mt-6 flex justify-end">
                        <button
                          type="submit"
                          className="h-10 px-6 bg-brand text-white text-[13.5px] font-bold rounded-xl hover:bg-[#473fd6] transition-all shadow-[0_4px_12px_rgba(91,82,242,0.3)]"
                        >
                          Save Links
                        </button>
                      </div>
                    </form>
                  </div>
                </div>
              )}

              {/* Notification Settings */}
              {settingsTab === "notifications" && (
                <div className="bg-bg-surface-1 border border-[var(--line)] rounded-2xl overflow-hidden">
                  <div className="px-[22px] py-[18px] border-b border-[var(--line)] text-[15px] font-bold text-text-primary">
                    Notification Preferences
                  </div>
                  <div className="p-[22px]">
                    {/* Push Notifications Toggle */}
                    <PushNotificationSetting />

                    {[
                      {
                        id: "newFollowers",
                        label: "New followers",
                        desc: "When someone follows your profile",
                        default: true,
                      },
                      {
                        id: "reactions",
                        label: "Reactions on uploads",
                        desc: "When someone reacts to your documents",
                        default: true,
                      },
                      {
                        id: "comments",
                        label: "Comments on uploads",
                        desc: "When someone comments on your content",
                        default: true,
                      },
                      {
                        id: "replies",
                        label: "Replies to comments",
                        desc: "When someone replies to your comment",
                        default: true,
                      },
                      {
                        id: "mentions",
                        label: "@Mentions",
                        desc: "When someone mentions you in a post",
                        default: true,
                      },
                      {
                        id: "newUploads",
                        label: "New uploads by followed",
                        desc: "When users you follow upload new documents",
                        default: false,
                      },
                      {
                        id: "accountUpdates",
                        label: "Account status updates",
                        desc: "Important account notifications",
                        default: true,
                        locked: true,
                      },
                      {
                        id: "weeklyDigest",
                        label: "Weekly digest",
                        desc: "Summary of your weekly activity",
                        default: false,
                      },
                      {
                        id: "emailNotifications",
                        label: "Email notifications",
                        desc: "Receive notifications via email",
                        default: false,
                      },
                    ].map((n, i) => {
                      const prefs = user?.notificationPreferences || {};
                      const isChecked = typeof prefs[n.id] === "boolean" ? prefs[n.id] : n.default;

                      return (
                        <div
                          key={i}
                          className="flex items-center justify-between py-3.5 border-b border-[var(--line)] last:border-b-0"
                        >
                          <div className="flex-1 mr-4">
                            <p className="text-sm font-semibold text-text-primary mb-0.5">{n.label}</p>
                            <p className="text-xs text-text-muted">{n.desc}</p>
                          </div>
                          <label className="relative w-12 h-[26px] shrink-0">
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={async (e) => {
                                if (n.locked || !user) return;
                                try {
                                  await updateDoc(doc(db, "users", user.uid), {
                                    [`notificationPreferences.${n.id}`]: e.target.checked,
                                  });
                                  toast.success("Preferences updated");
                                } catch {
                                  toast.error("Failed to update preferences");
                                }
                              }}
                              aria-label={n.label}
                              disabled={n.locked}
                              className="sr-only peer"
                            />
                            <span className="absolute inset-0 cursor-pointer rounded-full bg-white/10 peer-checked:bg-brand transition-[background] duration-200" />
                            <span
                              className="absolute w-5 h-5 rounded-full bg-white left-[3px] top-[3px] shadow-[0_2px_6px_rgba(0,0,0,0.3)] transition-transform duration-200 peer-checked:translate-x-[22px]"
                              style={{ transitionTimingFunction: "cubic-bezier(0.34,1.56,0.64,1)" }}
                            />
                          </label>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
      {showNewPassword && (
        <Sheet
          label="Add a password"
          compact
          close={() => {
            setNewPassword("");
            setShowNewPassword(false);
          }}
        >
          <form
            className="space-y-4"
            onSubmit={async (e) => {
              e.preventDefault();
              if (!auth.currentUser?.email || linkingPassword) return;
              setLinkingPassword(true);
              try {
                await linkWithCredential(
                  auth.currentUser,
                  EmailAuthProvider.credential(auth.currentUser.email, newPassword),
                );
                setNewPassword("");
                setShowNewPassword(false);
                toast.success("Password login added.");
              } catch {
                toast.error("Couldn’t add a password. Sign in again and retry.");
              } finally {
                setLinkingPassword(false);
              }
            }}
          >
            <label className="ws-field">
              New password
              <input
                type="password"
                minLength={8}
                autoComplete="new-password"
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
            </label>
            <p className="text-sm text-text-muted">Use at least eight characters.</p>
            <button className="ws-btn" disabled={linkingPassword}>
              {linkingPassword ? "Saving…" : "Save password"}
            </button>
          </form>
        </Sheet>
      )}
      <OtpModal
        isOpen={showMfaModal}
        onClose={() => setShowMfaModal(false)}
        email={user?.email || ""}
        purpose="two_factor"
        title="Enable Two-Factor Authentication"
        description="Enter the verification code sent to"
        onVerified={async () => {
          setShowMfaModal(false);
          if (!user || !mfaTarget) return;
          try {
            const currentMethods = user?.twoFactorMethods || [];
            const enabledMethods = [...new Set([...currentMethods, mfaTarget])];
            await updateDoc(doc(db, "users", user.uid), {
              twoFactorEnabled: true,
              twoFactorMethods: enabledMethods,
            });
            toast.success(`2FA setup complete for ${mfaTarget} login`);
          } catch {
            toast.error("Failed to save 2FA setup");
          }
        }}
      />
    </>
  );
}

function PushNotificationSetting() {
  const { permission, requestPermissionAndGetToken } = useFCM(false);

  const isEnabled = permission === "granted";

  return (
    <div className="flex items-center justify-between py-3.5 border-b border-[var(--line)]">
      <div className="flex-1 mr-4">
        <p className="text-sm font-semibold text-text-primary mb-0.5">Push Notifications</p>
        <p className="text-xs text-text-muted">Receive browser notifications for important activity</p>
      </div>
      <label className="relative w-12 h-[26px] shrink-0">
        <input
          type="checkbox"
          checked={isEnabled}
          onChange={async (e) => {
            if (e.target.checked) {
              await requestPermissionAndGetToken();
            } else {
              alert("To disable notifications, please change your browser site settings.");
            }
          }}
          aria-label="Push notifications"
          className="peer sr-only"
        />
        <div className="absolute inset-0 bg-white/10 rounded-full transition-colors peer-checked:bg-brand"></div>
        <div className="absolute left-[3px] top-[3px] w-5 h-5 bg-white rounded-full shadow-md transition-transform peer-checked:translate-x-[22px]"></div>
      </label>
    </div>
  );
}

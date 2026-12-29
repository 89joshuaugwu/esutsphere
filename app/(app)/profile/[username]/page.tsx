"use client";
import { BADGE_DATA } from "@/constants/badges";
import { Sheet } from "@/components/ui/Workspace";
import { firebaseReady } from "@/lib/firebase";
import { use, useState, useEffect } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import {
  MapPin,
  Calendar,
  MessageCircle,
  Upload,
  PenLine,
  Heart,
  LogIn,
  UserPlus,
  Loader2,
  UserX,
  Hash,
  Bell,
  BellOff,
  ChevronDown,
  Mail,
  Share2,
} from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { type MemberProfile, getUserByUsername, toggleFollow, isFollowing } from "@/lib/firestore";
import type { FeedPostData, Document as LibraryDocument, Post } from "@/types";
import { db } from "@/lib/firebase";
import { collection, query, where, getDocs, orderBy, limit } from "firebase/firestore";
import FeedPost from "@/components/feed/FeedPost";
import DocumentCard from "@/components/library/DocumentCard";
import toast from "react-hot-toast";

export default function ProfilePage({ params }: { params: Promise<{ username: string }> }) {
  const { username } = use(params);
  const [activeTab, setActiveTab] = useState<"feeds" | "uploads" | "posts" | "badges">("feeds");
  const { user } = useAuth();
  const isLoggedIn = !!user;
  const [profile, setProfile] = useState<MemberProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [serviceError, setServiceError] = useState(false);
  const [retry, setRetry] = useState(0);
  const [notFound, setNotFound] = useState(false);
  const [viewerImage, setViewerImage] = useState<string | null>(null);

  // Data states
  const [isFollowingUser, setIsFollowingUser] = useState(false);
  const [followLoading, setFollowLoading] = useState(false);
  const [subPrefs, setSubPrefs] = useState<{ uploads: boolean; blogPosts: boolean } | null>(null);
  const [showSubDropdown, setShowSubDropdown] = useState(false);
  const [subLoading, setSubLoading] = useState(false);
  const [feeds, setFeeds] = useState<FeedPostData[]>([]);
  const [uploads, setUploads] = useState<LibraryDocument[]>([]);
  const [posts, setPosts] = useState<Post[]>([]);
  const [dataLoading, setDataLoading] = useState(false);

  const viewerId = user?.uid;
  const owner = user?.username === username ? user : null;
  useEffect(() => {
    if (!firebaseReady || !viewerId) return;
    let ignore = false;
    async function fetchProfile() {
      setLoading(true);
      setNotFound(false);
      setServiceError(false);
      try {
        // The member's own profile is already available through the authenticated listener.
        const fetched: MemberProfile | null = owner || (await getUserByUsername(username));
        if (ignore) return;
        if (!fetched) {
          setNotFound(true);
        } else {
          setProfile(fetched);
          try {
            const { getCountFromServer, query, collection, where } = await import("firebase/firestore");
            const feedsQ = query(collection(db, "feed"), where("authorId", "==", fetched.uid));
            const postsQ = query(collection(db, "posts"), where("authorId", "==", fetched.uid));
            const uploadsQ = query(collection(db, "documents"), where("uploaderId", "==", fetched.uid));
            const [feedsSnap, postsSnap, uploadsSnap] = await Promise.all([
              getCountFromServer(feedsQ),
              getCountFromServer(postsQ),
              getCountFromServer(uploadsQ),
            ]);

            if (ignore) return;
            const feedsCount = feedsSnap.data().count;
            const postsCount = postsSnap.data().count;
            const uploadsCount = uploadsSnap.data().count;

            setProfile((prev) =>
              prev
                ? {
                    ...prev,
                    feedsCount,
                    postsCount,
                    uploadsCount,
                  }
                : prev,
            );

            if (viewerId !== fetched.uid) return;
            import("@/lib/gamification").then(async ({ recalculateUserPointsAndBadges }) => {
              const updated = await recalculateUserPointsAndBadges(fetched.uid);
              if (updated && !ignore) {
                setProfile((prev) =>
                  prev
                    ? {
                        ...prev,
                        points: updated.points,
                        badges: updated.badges as MemberProfile["badges"],
                      }
                    : prev,
                );
              }
            });
          } catch (err) {
            console.error("Error fetching aggregate counts:", err);
          }
        }
      } catch {
        if (!ignore) setServiceError(true);
      } finally {
        if (!ignore) setLoading(false);
      }
    }
    if (username) fetchProfile();
    return () => {
      ignore = true;
    };
  }, [username, viewerId, owner, retry]);

  // Check follow and subscription status when profile loads
  useEffect(() => {
    if (user && profile) {
      isFollowing(user.uid, profile.uid).then(setIsFollowingUser);

      import("@/lib/firestore").then(({ getSubscription }) => {
        getSubscription(user.uid, profile.uid).then((sub) => {
          if (sub) {
            setSubPrefs(sub.notifyOn || { uploads: true, blogPosts: true });
          } else {
            setSubPrefs(null);
          }
        });
      });
    }
  }, [user, profile]);

  // Fetch tab data
  useEffect(() => {
    if (!user || !profile) return;

    async function fetchData() {
      setDataLoading(true);
      try {
        const { isContentVisible } = await import("@/lib/privacy");
        if (activeTab === "feeds" && feeds.length === 0) {
          const q = query(
            collection(db, "feed"),
            where("authorId", "==", profile!.uid),
            orderBy("createdAt", "desc"),
            limit(20),
          );
          const snap = await getDocs(q);
          const raw = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as FeedPostData);
          setFeeds(raw.filter((item) => isContentVisible(item, user)));
        } else if (activeTab === "uploads" && uploads.length === 0) {
          const q = query(
            collection(db, "documents"),
            where("uploaderId", "==", profile!.uid),
            orderBy("createdAt", "desc"),
            limit(20),
          );
          const snap = await getDocs(q);
          const raw = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as LibraryDocument);
          setUploads(raw.filter((item) => item.isApproved !== false && isContentVisible(item, user)));
        } else if (activeTab === "posts" && posts.length === 0) {
          const q = query(
            collection(db, "posts"),
            where("authorId", "==", profile!.uid),
            orderBy("createdAt", "desc"),
            limit(20),
          );
          const snap = await getDocs(q);
          const raw = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Post);
          setPosts(raw.filter((item) => item.isPublished !== false && isContentVisible(item, user)));
        }
      } catch (err) {
        console.error("Failed to load tab data:", err);
      } finally {
        setDataLoading(false);
      }
    }
    fetchData();
  }, [activeTab, profile, user, feeds.length, posts.length, uploads.length]);

  const handleFollow = async () => {
    if (!user || !profile) return;
    setFollowLoading(true);
    try {
      const currentlyFollowing = await isFollowing(user.uid, profile.uid);
      await toggleFollow(user.uid, profile.uid);
      setIsFollowingUser(!currentlyFollowing);

      // If unfollowing, unsubscribe from bell notifications too
      if (currentlyFollowing && subPrefs !== null) {
        const { toggleSubscription } = await import("@/lib/firestore");
        await toggleSubscription(user.uid, profile.uid, true);
        setSubPrefs(null);
      }

      setProfile((prev) =>
        prev
          ? {
              ...prev,
              followersCount: (prev.followersCount || 0) + (currentlyFollowing ? -1 : 1),
            }
          : prev,
      );
      toast.success(currentlyFollowing ? "Unfollowed user" : "Following user!");
    } catch {
      toast.error("Failed to update follow status");
    } finally {
      setFollowLoading(false);
    }
  };

  const handleSubscribeToggle = async () => {
    if (!user || !profile) return;
    setSubLoading(true);
    try {
      const { toggleSubscription } = await import("@/lib/firestore");
      const currentlySub = subPrefs !== null;

      await toggleSubscription(user.uid, profile.uid, currentlySub);

      if (currentlySub) {
        setSubPrefs(null);
        toast.success("Unsubscribed from notifications");
      } else {
        const defaults = { uploads: true, blogPosts: true };
        setSubPrefs(defaults);
        setIsFollowingUser(true);
        // Increment followersCount if not already following
        if (!isFollowingUser) {
          setProfile((prev) =>
            prev
              ? {
                  ...prev,
                  followersCount: (prev.followersCount || 0) + 1,
                }
              : prev,
          );
        }
        toast.success("Subscribed to notifications!");
      }
    } catch {
      toast.error("Failed to update subscription");
    } finally {
      setSubLoading(false);
    }
  };

  const handleSubPrefChange = async (type: "uploads" | "blogPosts", enabled: boolean) => {
    if (!user || !profile || !subPrefs) return;
    try {
      const { updateSubscriptionPrefs } = await import("@/lib/firestore");
      const newPrefs = { ...subPrefs, [type]: enabled };
      await updateSubscriptionPrefs(user.uid, profile.uid, newPrefs);
      setSubPrefs(newPrefs);
      toast.success("Subscription updated");
    } catch {
      toast.error("Failed to update preferences");
    }
  };

  const handleShareProfile = async () => {
    const url = window.location.href;
    const title = `${profile?.displayName || username}'s Profile on AcadeSphere`;

    try {
      if (navigator.share) {
        await navigator.share({ title, url });
      } else {
        await navigator.clipboard.writeText(url);
        toast.success("Profile link copied to clipboard!");
      }
    } catch {
      toast.error("Failed to share profile");
    }
  };

  // ── Auth gate: unauthenticated users cannot view profiles ──
  if (!isLoggedIn) {
    return (
      <div className="-mx-4 md:-mx-6 lg:-mx-8 -mt-4 md:-mt-6 lg:-mt-8 min-h-[80vh] flex items-center justify-center relative overflow-hidden">
        <div className="absolute inset-0 bg-[linear-gradient(135deg,rgba(91,82,242,0.15)_0%,rgba(15,153,150,0.08)_100%)]" />
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[500px] h-[500px] rounded-full bg-brand/[0.06] blur-[100px]" />
        <div
          className="relative z-10 text-center px-6 max-w-md mx-auto"
          style={{ animation: "card-enter 0.5s both" }}
        >
          <div className="w-20 h-20 rounded-full bg-brand/10 border border-brand/20 flex items-center justify-center mx-auto mb-6">
            <UserPlus className="w-9 h-9 text-brand-light" />
          </div>
          <h2 className="font-display text-[26px] md:text-[32px] text-text-primary mb-3">Join AcadeSphere</h2>
          <p className="text-sm md:text-[15px] text-text-muted leading-relaxed mb-8">
            Sign in or create an account to view <strong className="text-text-secondary">@{username}</strong>
            &apos;s profile.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Link
              href="/login"
              className="h-11 px-6 rounded-[10px] bg-brand text-white text-sm font-bold flex items-center justify-center gap-2 shadow-[0_6px_20px_rgba(91,82,242,0.35)] hover:-translate-y-[2px] transition-all"
            >
              <LogIn className="w-4 h-4" /> Sign In
            </Link>
            <Link
              href="/signup"
              className="h-11 px-6 rounded-[10px] bg-white/[0.06] border border-white/[0.1] text-text-primary text-sm font-bold flex items-center justify-center gap-2 hover:bg-white/[0.1] transition-all"
            >
              <UserPlus className="w-4 h-4" /> Create Account
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // ── Loading state ──
  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="w-7 h-7 text-brand-light animate-spin" />
      </div>
    );
  }

  if (serviceError)
    return (
      <div className="ws-empty" role="alert">
        <h1>Profile temporarily unavailable</h1>
        <p>We couldn’t load this profile. Check your connection and try again.</p>
        <button className="ws-btn" onClick={() => setRetry((n) => n + 1)}>
          Try again
        </button>
      </div>
    );

  // ── Profile not found ──
  if (notFound || !profile) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="text-center px-6" style={{ animation: "card-enter 0.4s both" }}>
          <div className="w-20 h-20 rounded-2xl bg-error/10 border border-error/20 flex items-center justify-center mx-auto mb-5">
            <UserX className="w-9 h-9 text-error" />
          </div>
          <h2 className="text-[22px] font-bold text-text-primary mb-2">Profile Not Found</h2>
          <p className="text-[14px] text-text-muted mb-6 max-w-[300px] mx-auto">
            The user <strong className="text-text-secondary">@{username}</strong> doesn&apos;t exist or has
            been removed.
          </p>
          <Link
            href="/explore"
            className="h-10 px-5 rounded-lg bg-brand/[0.14] border border-brand/30 text-brand-light text-[13px] font-semibold hover:bg-brand/[0.24] transition-all inline-flex items-center gap-2"
          >
            Explore Users
          </Link>
        </div>
      </div>
    );
  }

  const isOwner = user?.username === username;
  const avatarUrl = profile.profilePicture || `https://api.dicebear.com/7.x/avataaars/svg?seed=${username}`;
  const joinDate = profile.createdAt
    ? new Date(profile.createdAt.seconds * 1000).toLocaleDateString("en-NG", {
        month: "short",
        year: "numeric",
      })
    : "Unknown";

  const tabs = [
    { key: "feeds" as const, label: "Feed", count: profile.feedsCount || 0 },
    { key: "posts" as const, label: "Articles", count: profile.postsCount || 0 },
    { key: "uploads" as const, label: "Uploads", count: profile.uploadsCount || 0 },
    { key: "badges" as const, label: "Badges", count: profile.badges?.length || 0 },
  ];

  return (
    <div className="profile-page">
      {/* ── Cover Photo ──────────────────────────────────── */}
      <div
        className="profile-cover"
        role={profile.coverPhoto ? "button" : undefined}
        tabIndex={profile.coverPhoto ? 0 : undefined}
        onKeyDown={(e) => {
          if (e.key === "Enter" && profile.coverPhoto) setViewerImage(profile.coverPhoto);
        }}
        onClick={() => {
          if (profile.coverPhoto) setViewerImage(profile.coverPhoto);
        }}
      >
        {profile.coverPhoto ? (
          <img src={profile.coverPhoto} alt="Cover" className="w-full h-full object-cover" />
        ) : (
          <img alt="" width={130} height={130} className="profile-mark" src="/brand/symbol-reverse.svg" />
        )}
      </div>

      {/* ── Profile Header ──────────────────────────────── */}
      <div className="profile-head">
        {/* Avatar */}
        <div className="relative w-fit -mt-[52px] mb-3.5">
          <motion.img
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.4 }}
            src={avatarUrl}
            alt={profile.displayName}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === "Enter") setViewerImage(avatarUrl);
            }}
            onClick={() => setViewerImage(avatarUrl)}
            className={`w-[104px] h-[104px] rounded-full object-cover border-4 border-bg-base shadow-md cursor-pointer hover:opacity-90 transition-opacity ${profile.isVerified ? "outline-3 outline-brand outline-offset-[3px]" : ""}`}
          />
          {/* Online indicator - no edit buttons on avatar */}
        </div>

        {/* Action buttons — absolute right */}
        <div className="profile-controls">
          <button
            onClick={handleShareProfile}
            className="h-[38px] w-[38px] rounded-full bg-white/[0.04] text-text-muted border border-[var(--line)] hover:bg-white/[0.08] hover:text-text-primary transition-all flex items-center justify-center cursor-pointer"
            title="Share Profile"
          >
            <Share2 className="w-4 h-4" />
          </button>
          {isOwner ? (
            <Link
              href="/dashboard?tab=settings"
              className="h-[38px] px-[18px] rounded-full bg-transparent text-text-muted border border-[var(--line)] text-sm font-medium hover:bg-white/[0.06] hover:text-text-primary transition-all inline-flex items-center"
            >
              Edit Profile
            </Link>
          ) : (
            <>
              <button
                onClick={handleFollow}
                disabled={followLoading}
                className={`h-[38px] px-5 rounded-full text-sm font-bold border-none transition-all disabled:opacity-50 ${
                  isFollowingUser
                    ? "bg-white/[0.08] text-text-primary hover:bg-white/[0.12]"
                    : "bg-brand text-white shadow-[0_4px_16px_rgba(91,82,242,0.4)] hover:scale-[1.04] hover:shadow-[0_8px_24px_rgba(91,82,242,0.55)]"
                }`}
              >
                {followLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin mx-auto" />
                ) : isFollowingUser ? (
                  "Following"
                ) : (
                  "Follow"
                )}
              </button>

              {isFollowingUser && (
                <div className="relative">
                  <button
                    onClick={() => setShowSubDropdown(!showSubDropdown)}
                    disabled={subLoading}
                    className={`h-[38px] px-3 rounded-full text-sm font-bold border border-[var(--line)] transition-all flex items-center gap-1.5 ${
                      subPrefs !== null
                        ? "bg-brand/10 text-brand-light hover:bg-brand/20 border-brand/20"
                        : "bg-white/[0.04] text-text-muted hover:text-text-primary hover:bg-white/[0.08]"
                    }`}
                    title="Notification Preferences"
                  >
                    {subLoading ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : subPrefs !== null ? (
                      <Bell className="w-4 h-4 fill-current text-brand-light" />
                    ) : (
                      <BellOff className="w-4 h-4" />
                    )}
                    <ChevronDown className="w-3.5 h-3.5 opacity-60" />
                  </button>

                  {showSubDropdown && (
                    <>
                      <div className="fixed inset-0 z-40" onClick={() => setShowSubDropdown(false)} />
                      <div className="absolute right-0 mt-2 w-[220px] bg-bg-surface-2 border border-[var(--line)] rounded-2xl p-3 shadow-[0_8px_30px_rgb(0,0,0,0.5)] z-50 animate-in fade-in slide-in-from-top-2 duration-150">
                        <div className="px-2 py-1.5 border-b border-[var(--line)] mb-1.5">
                          <p className="text-xs font-bold text-text-disabled uppercase tracking-wider">
                            Bell Notifications
                          </p>
                        </div>
                        {subPrefs === null ? (
                          <button
                            onClick={() => {
                              handleSubscribeToggle();
                              setShowSubDropdown(false);
                            }}
                            className="w-full text-left px-3 py-2 rounded-xl text-sm font-medium text-text-primary hover:bg-white/[0.06] flex items-center gap-2 transition-colors"
                          >
                            <Bell className="w-4 h-4 text-brand-light" /> Subscribe
                          </button>
                        ) : (
                          <div className="space-y-1">
                            <label className="flex items-center justify-between px-3 py-2 rounded-xl hover:bg-white/[0.04] cursor-pointer transition-colors">
                              <span className="text-sm font-medium text-text-primary">New Uploads</span>
                              <input
                                type="checkbox"
                                checked={subPrefs.uploads}
                                onChange={(e) => handleSubPrefChange("uploads", e.target.checked)}
                                className="w-4 h-4 text-brand bg-white/10 border-white/20 rounded focus:ring-brand"
                              />
                            </label>
                            <label className="flex items-center justify-between px-3 py-2 rounded-xl hover:bg-white/[0.04] cursor-pointer transition-colors">
                              <span className="text-sm font-medium text-text-primary">New Blog Posts</span>
                              <input
                                type="checkbox"
                                checked={subPrefs.blogPosts}
                                onChange={(e) => handleSubPrefChange("blogPosts", e.target.checked)}
                                className="w-4 h-4 text-brand bg-white/10 border-white/20 rounded focus:ring-brand"
                              />
                            </label>
                            <div className="h-px bg-white/[0.06] my-1.5" />
                            <button
                              onClick={() => {
                                handleSubscribeToggle();
                                setShowSubDropdown(false);
                              }}
                              className="w-full text-left px-3 py-2 rounded-xl text-sm font-medium text-error hover:bg-error/10 flex items-center gap-2 transition-colors"
                            >
                              <BellOff className="w-4 h-4 text-error" /> Unsubscribe
                            </button>
                          </div>
                        )}
                      </div>
                    </>
                  )}
                </div>
              )}
            </>
          )}
        </div>

        {/* Name + Username */}
        <h1 className="text-2xl font-extrabold text-text-primary flex items-center gap-2.5 mb-1">
          {profile.displayName}
          {profile.isVerified && <span className="text-brand-light text-base">✓</span>}
        </h1>
        <p className="text-sm font-medium text-text-muted mb-2.5">@{profile.username}</p>

        {/* Bio */}
        {profile.bio && (
          <p className="text-[15px] text-text-secondary leading-6 max-w-[540px] mb-3">{profile.bio}</p>
        )}

        {/* Social Links */}
        {profile.socials && Object.values(profile.socials).some((v) => v) && (
          <div className="flex items-center gap-3 mb-4">
            {profile.socials.whatsapp && (
              <a
                href={`https://wa.me/${profile.socials.whatsapp.replace(/[^0-9]/g, "")}`}
                target="_blank"
                rel="noreferrer"
                className="w-8 h-8 rounded-full bg-[#25D366]/10 text-[#25D366] flex items-center justify-center hover:bg-[#25D366]/20 transition-all cursor-pointer border border-[#25D366]/20"
                title="WhatsApp"
              >
                <MessageCircle className="w-4 h-4" />
              </a>
            )}
            {profile.socials.twitter && (
              <a
                href={`https://twitter.com/${profile.socials.twitter.replace("@", "")}`}
                target="_blank"
                rel="noreferrer"
                className="w-8 h-8 rounded-full bg-[#1DA1F2]/10 text-[#1DA1F2] flex items-center justify-center hover:bg-[#1DA1F2]/20 transition-all cursor-pointer border border-[#1DA1F2]/20"
                title="X (Twitter)"
              >
                <svg viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4">
                  <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                </svg>
              </a>
            )}
            {profile.socials.facebook && (
              <a
                href={
                  profile.socials.facebook.startsWith("http")
                    ? profile.socials.facebook
                    : `https://facebook.com/${profile.socials.facebook}`
                }
                target="_blank"
                rel="noreferrer"
                className="w-8 h-8 rounded-full bg-[#1877F2]/10 text-[#1877F2] flex items-center justify-center hover:bg-[#1877F2]/20 transition-all cursor-pointer border border-[#1877F2]/20"
                title="Facebook"
              >
                <svg viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4">
                  <path d="M9.198 21.5h4V12h3l.395-3h-3.395V7.5a1 1 0 011-1h2.5V3.5h-3.5c-2.761 0-5 2.239-5 5V9h-2v3h2v9.5z" />
                </svg>
              </a>
            )}
            {profile.socials.telegram && (
              <a
                href={`https://t.me/${profile.socials.telegram.replace("@", "")}`}
                target="_blank"
                rel="noreferrer"
                className="w-8 h-8 rounded-full bg-[#0088cc]/10 text-[#0088cc] flex items-center justify-center hover:bg-[#0088cc]/20 transition-all cursor-pointer border border-[#0088cc]/20"
                title="Telegram"
              >
                <svg viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4">
                  <path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.892-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z" />
                </svg>
              </a>
            )}
            {profile.socials.instagram && (
              <a
                href={`https://instagram.com/${profile.socials.instagram.replace("@", "")}`}
                target="_blank"
                rel="noreferrer"
                className="w-8 h-8 rounded-full bg-[#E1306C]/10 text-[#E1306C] flex items-center justify-center hover:bg-[#E1306C]/20 transition-all cursor-pointer border border-[#E1306C]/20"
                title="Instagram"
              >
                <svg viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4">
                  <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.052.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98C8.333 23.986 8.741 24 12 24c3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 100 12.324 6.162 6.162 0 000-12.324zM12 16a4 4 0 110-8 4 4 0 010 8zm6.406-11.845a1.44 1.44 0 100 2.881 1.44 1.44 0 000-2.881z" />
                </svg>
              </a>
            )}
            {profile.socials.email && (
              <a
                href={`mailto:${profile.socials.email}`}
                className="w-8 h-8 rounded-full bg-brand/10 text-brand-light flex items-center justify-center hover:bg-brand/20 transition-all cursor-pointer border border-brand/20"
                title="Email"
              >
                <Mail className="w-4 h-4" />
              </a>
            )}
          </div>
        )}

        {/* Meta */}
        <div className="flex items-center gap-4 flex-wrap">
          <span className="flex items-center gap-1.5 text-[13px] text-text-muted">
            <MapPin className="w-3.5 h-3.5" /> {profile.department} · {profile.currentLevel}
          </span>
          <span className="flex items-center gap-1.5 text-[13px] text-text-muted">
            <Calendar className="w-3.5 h-3.5" /> Joined {joinDate}
          </span>
        </div>
      </div>

      {/* ── Stats Row ──────────────────────────────────── */}
      <div className="profile-totals">
        {[
          ["Followers", profile.followersCount],
          ["Following", profile.followingCount],
          ["Downloads", profile.totalDownloads],
          ["Points", profile.points],
        ].map(([label, value]) => (
          <div key={label}>
            <strong>{(value || 0).toLocaleString("en-NG")}</strong>
            {label}
          </div>
        ))}
      </div>
      {/* ── Badges Row ──────────────────────────────────── */}
      {profile.badges && profile.badges.length > 0 && (
        <div className="px-6 md:px-10 py-4 border-b border-[var(--line)] flex items-center gap-2.5 flex-wrap">
          {profile.badges.map((b) => {
            const badge = BADGE_DATA[b];
            if (!badge) return null;
            return (
              <span
                key={b}
                className="group relative inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold cursor-default"
                style={{
                  backgroundColor: `rgba(${badge.rgb}, 0.12)`,
                  color: badge.color,
                  border: `1px solid rgba(${badge.rgb}, 0.25)`,
                }}
              >
                <span>{badge.emoji}</span>
                {badge.name}
                <span className="absolute bottom-full left-1/2 -translate-x-1/2 -translate-y-1 mb-1 bg-bg-surface-3 border border-[var(--line)] rounded-lg px-2.5 py-1.5 text-xs font-normal text-text-secondary whitespace-nowrap opacity-0 group-hover:opacity-100 transition-all pointer-events-none shadow-[0_4px_16px_rgba(0,0,0,0.4)]">
                  {badge.desc}
                </span>
              </span>
            );
          })}
        </div>
      )}

      {/* ── Profile Tabs ──────────────────────────────────── */}
      <div className="ws-tabs">
        {tabs.map((t) => (
          <button
            key={t.key}
            aria-pressed={activeTab === t.key}
            onClick={() => setActiveTab(t.key)}
            className={`px-5 py-3.5 text-sm font-semibold flex items-center gap-2 border-b-2 -mb-px transition-all ${
              activeTab === t.key
                ? "text-brand-light border-brand"
                : "text-text-muted border-transparent hover:text-text-secondary"
            }`}
          >
            {t.label}
            <span
              className={`text-xs font-semibold rounded-full px-[7px] py-[2px] ${
                activeTab === t.key ? "bg-brand/15 text-brand-light" : "bg-white/[0.06] text-text-disabled"
              }`}
            >
              {t.count}
            </span>
          </button>
        ))}
      </div>

      {/* ── Tab Content ──────────────────────────────────── */}
      <div className="profile-content">
        {activeTab === "feeds" && (
          <div className="space-y-4">
            {dataLoading && feeds.length === 0 ? (
              <div className="flex justify-center py-10">
                <Loader2 className="w-6 h-6 animate-spin text-brand" />
              </div>
            ) : feeds.length > 0 ? (
              feeds.map((post) => <FeedPost key={post.id} post={post} />)
            ) : (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <Hash className="w-14 h-14 text-white/[0.08] mb-3" />
                <p className="text-text-muted mb-4">No feeds yet.</p>
                {isOwner && (
                  <Link
                    href="/feed"
                    className="flex items-center gap-2 bg-brand text-white text-sm font-semibold px-5 py-2.5 rounded-[10px] hover:bg-[#473fd6] transition-colors"
                  >
                    <PenLine className="w-4 h-4" /> Post a feed
                  </Link>
                )}
              </div>
            )}
          </div>
        )}

        {activeTab === "uploads" && (
          <div className="space-y-4">
            {dataLoading && uploads.length === 0 ? (
              <div className="flex justify-center py-10">
                <Loader2 className="w-6 h-6 animate-spin text-brand" />
              </div>
            ) : uploads.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {uploads.map((doc) => (
                  <DocumentCard key={doc.id} doc={doc} />
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <Upload className="w-14 h-14 text-white/[0.08] mb-3" />
                <p className="text-text-muted mb-4">No documents uploaded yet.</p>
                {isOwner && (
                  <Link
                    href="/library"
                    className="flex items-center gap-2 bg-brand text-white text-sm font-semibold px-5 py-2.5 rounded-[10px] hover:bg-[#473fd6] transition-colors"
                  >
                    <Upload className="w-4 h-4" /> Upload your first document
                  </Link>
                )}
              </div>
            )}
          </div>
        )}

        {activeTab === "posts" && (
          <div className="space-y-4">
            {dataLoading && posts.length === 0 ? (
              <div className="flex justify-center py-10">
                <Loader2 className="w-6 h-6 animate-spin text-brand" />
              </div>
            ) : posts.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {posts.map((post) => (
                  <Link
                    key={post.id}
                    href={`/blog/${post.slug}`}
                    className="group bg-bg-surface-1 border border-[var(--line)] rounded-2xl overflow-hidden transition-all hover:border-[var(--line)] hover:-translate-y-[2px] flex flex-col"
                  >
                    <div className="h-[140px] overflow-hidden">
                      {post.coverImage ? (
                        <img
                          src={post.coverImage}
                          alt={post.title}
                          className="w-full h-full object-cover transition-transform group-hover:scale-[1.04]"
                        />
                      ) : (
                        <div className="h-full bg-brand/10 flex items-center justify-center text-3xl opacity-60">
                          📝
                        </div>
                      )}
                    </div>
                    <div className="p-4 flex-1 flex flex-col">
                      <h3 className="font-display text-base text-text-primary leading-[1.3] line-clamp-2 group-hover:text-brand-light transition-colors mb-2">
                        {post.title}
                      </h3>
                      <div className="flex items-center gap-3 text-xs text-text-disabled mt-auto">
                        <span className="flex items-center gap-1">
                          <Heart className="w-3.5 h-3.5" /> {post.likesCount || 0}
                        </span>
                        <span className="flex items-center gap-1">
                          <MessageCircle className="w-3.5 h-3.5" /> {post.commentsCount || 0}
                        </span>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <PenLine className="w-14 h-14 text-white/[0.08] mb-3" />
                <p className="text-text-muted mb-4">No blog posts yet.</p>
                {isOwner && (
                  <Link
                    href="/blog/write"
                    className="flex items-center gap-2 bg-brand text-white text-sm font-semibold px-5 py-2.5 rounded-[10px] hover:bg-[#473fd6] transition-colors"
                  >
                    <PenLine className="w-4 h-4" /> Write your first post
                  </Link>
                )}
              </div>
            )}
          </div>
        )}

        {activeTab === "badges" && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {(profile.badges || []).map((b, i) => {
              const badge = BADGE_DATA[b];
              if (!badge) return null;
              return (
                <div
                  key={b}
                  className="bg-bg-surface-1 border border-[var(--line)] rounded-2xl p-5 text-center relative overflow-hidden hover:-translate-y-[3px] hover:shadow-[0_12px_32px_rgba(0,0,0,0.4)] transition-all"
                  style={{ animation: `card-enter 0.4s cubic-bezier(0.16,1,0.3,1) ${i * 80}ms both` }}
                >
                  <div
                    className="absolute top-0 left-0 right-0 h-[2px]"
                    style={{ background: badge.color }}
                  />
                  <div
                    className="w-16 h-16 rounded-2xl flex items-center justify-center text-4xl mx-auto mb-3"
                    style={{
                      backgroundColor: `rgba(${badge.rgb}, 0.12)`,
                      border: `1px solid rgba(${badge.rgb}, 0.25)`,
                    }}
                  >
                    {badge.emoji}
                  </div>
                  <p className="text-sm font-bold text-text-primary mb-1.5">{badge.name}</p>
                  <p className="text-xs text-text-muted leading-[18px]">{badge.desc}</p>
                </div>
              );
            })}
            {(!profile.badges || profile.badges.length === 0) && (
              <div className="col-span-full text-center py-12">
                <p className="text-text-muted">No badges earned yet.</p>
              </div>
            )}
          </div>
        )}
      </div>

      {viewerImage && (
        <Sheet label="Profile image" close={() => setViewerImage(null)}>
          <img
            alt="Expanded view"
            className="max-h-[72vh] object-contain mx-auto rounded-xl"
            src={viewerImage}
          />
        </Sheet>
      )}
    </div>
  );
}

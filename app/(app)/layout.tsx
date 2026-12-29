"use client";
import { BADGE_DATA } from "@/constants/badges";
import { Sheet } from "@/components/ui/Workspace";
import { db } from "@/lib/firebase";
import { doc, onSnapshot } from "firebase/firestore";
import { useFCM } from "@/hooks/useFCM";
import { Suspense, useState, useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import TopNav from "@/components/layout/TopNav";
import Sidebar from "@/components/layout/Sidebar";
import BottomTabBar from "@/components/layout/BottomTabBar";
import LandingNav from "@/components/landing/LandingNav";
import { useAuth } from "@/hooks/useAuth";
import { ArrowUpRight, X, Megaphone, ShieldAlert, Download, Wifi, WifiOff } from "lucide-react";
import { usePWAInstall } from "@/hooks/usePWAInstall";
import { motion, AnimatePresence } from "motion/react";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const pathname = usePathname();
  const isLoggedIn = !!user;
  const isPending = user && user.approvalStatus !== "approved";

  useEffect(() => {
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/firebase-messaging-sw.js").catch(() => {});
    }
  }, []);

  // While auth is loading, show a minimal shell to avoid flicker
  if (loading && !["/about", "/privacy", "/terms", "/contact"].includes(pathname)) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-bg-base">
        <span className="w-8 h-8 border-4 border-brand border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const isPublicStatic = ["/about", "/contact", "/privacy", "/terms"].includes(pathname);

  // ─── Non-authenticated OR Public Static Page: show landing nav, no sidebar/bottom bar ───
  if (!isLoggedIn || isPublicStatic) {
    return (
      <div className="flex flex-col min-h-screen">
        <LandingNav />
        <main className="flex-1 public-page">
          <div className={isPublicStatic ? "" : "wrap browse-content"}>{children}</div>
        </main>
      </div>
    );
  }

  return (
    <div className="workspace">
      <a className="ws-skip" href="#workspace">
        Skip to content
      </a>
      <TopNav />
      <Suspense fallback={null}>
        <Sidebar />
      </Suspense>
      <main id="workspace" className="ws-main">
        <ConnectivityBanner />
        {isPending && (
          <div className="ws-notice">
            <ShieldAlert size={20} />
            <div>
              <strong>Verification in progress</strong>
              <p>Explore the campus while you wait for posting and upload access.</p>
            </div>
          </div>
        )}
        <GlobalAnnouncementBanner />
        <div className="ws-content">{children}</div>
        <FCMPermissionBanner visible={pathname === "/notifications"} />
        {pathname === "/dashboard" && <PWAInstallBanner />}
        <BadgeMilestonePopup />
      </main>
      <BottomTabBar />
    </div>
  );
}

function FCMPermissionBanner({ visible }: { visible: boolean }) {
  const { permission, requestPermissionAndGetToken } = useFCM();
  const [dismissed, setDismissed] = useState(false);

  if (!visible || permission === "granted" || permission === "denied" || dismissed) {
    return null;
  }

  return (
    <div className="ws-notice">
      <div>
        <strong>Get updates on this device</strong>
        <p>Receive alerts about comments and new materials.</p>
      </div>
      <button className="ws-btn soft" onClick={() => setDismissed(true)}>
        Later
      </button>
      <button className="ws-btn" onClick={requestPermissionAndGetToken}>
        Enable alerts
      </button>
    </div>
  );
}

function PWAInstallBanner() {
  const { isInstallable, installApp } = usePWAInstall();
  const [dismissed, setDismissed] = useState(() => {
    try {
      return localStorage.getItem("esutsphere_pwa_dismissed") === "true";
    } catch {
      return false;
    }
  });

  if (!isInstallable || dismissed) return null;

  const handleDismiss = () => {
    localStorage.setItem("esutsphere_pwa_dismissed", "true");
    setDismissed(true);
  };

  const handleInstall = async () => {
    const success = await installApp();
    if (success) {
      localStorage.setItem("esutsphere_pwa_dismissed", "true");
      setDismissed(true);
    }
  };

  return (
    <div className="ws-notice">
      <Download size={19} />
      <div>
        <strong>Install AcadeSphere</strong>
        <p>Open your feed and saved resources from the home screen.</p>
      </div>
      <button className="ws-btn soft" onClick={handleDismiss}>
        Later
      </button>
      <button className="ws-btn" onClick={handleInstall}>
        Install
      </button>
    </div>
  );
}

function GlobalAnnouncementBanner() {
  const path = usePathname();
  const [preview, setPreview] = useState(false);
  const [settings, setSettings] = useState<{
    announcement?: string;
    advertImage?: string;
    advertLink?: string;
    showAdvert?: boolean;
  }>({});
  const [hidden, setHidden] = useState(() => {
    try {
      return Date.now() - Number(localStorage.getItem("esutsphere_advert_dismissed")) < 6 * 3600000;
    } catch {
      return false;
    }
  });
  useEffect(
    () =>
      onSnapshot(
        doc(db, "settings", "global"),
        (snap) => setSettings(snap.data() || {}),
        () => setSettings({}),
      ),
    [],
  );
  function dismiss() {
    setHidden(true);
    try {
      localStorage.setItem("esutsphere_advert_dismissed", String(Date.now()));
    } catch {}
  }
  const { announcement, advertImage, advertLink, showAdvert } = settings;
  const image = advertImage?.startsWith("https://") && (
    <img className="rounded-xl w-full max-h-[65vh] object-contain" alt="Campus promotion" src={advertImage} />
  );
  return (
    <>
      {announcement && (
        <div className="ws-notice">
          <Megaphone size={20} />
          <div>
            <strong>Campus announcement</strong>
            <p className="whitespace-pre-wrap">{announcement}</p>
          </div>
        </div>
      )}
      {path === "/feed" && image && showAdvert && !hidden && (
        <aside className="campus-promotion" aria-label="Campus promotion">
          <button onClick={() => setPreview(true)}>
            {image}
            <span>
              Campus promotion
              <strong>
                View details <ArrowUpRight size={16} />
              </strong>
            </span>
          </button>
          <button type="button" aria-label="Dismiss promotion" className="ws-circle" onClick={dismiss}>
            <X size={19} />
          </button>
          {preview && (
            <Sheet label="Campus promotion" close={() => setPreview(false)}>
              {image}
              {advertLink?.startsWith("https://") && (
                <a className="ws-btn mt-4" href={advertLink} target="_blank" rel="noopener noreferrer">
                  Visit website <ArrowUpRight size={17} />
                </a>
              )}
            </Sheet>
          )}
        </aside>
      )}
    </>
  );
}

function ConnectivityBanner() {
  const [status, setStatus] = useState<"none" | "offline" | "unstable" | "stable">("none");

  useEffect(() => {
    if (typeof window === "undefined") return;

    const handleOnline = () => {
      setStatus("stable");
      const t = setTimeout(() => {
        setStatus("none");
      }, 4000);
      return () => clearTimeout(t);
    };

    const handleOffline = () => {
      setStatus("offline");
    };

    if (!navigator.onLine) queueMicrotask(handleOffline);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    const conn = (
      navigator as Navigator & {
        connection?: EventTarget & { saveData: boolean; effectiveType: string; rtt: number };
      }
    ).connection;
    const checkSpeed = () => {
      if (navigator.onLine) {
        if (
          conn &&
          (conn.saveData ||
            conn.effectiveType === "2g" ||
            conn.effectiveType === "slow-2g" ||
            conn.rtt > 1200)
        ) {
          setStatus("unstable");
        } else setStatus((old) => (old === "unstable" ? "none" : old));
      }
    };

    if (conn) {
      conn.addEventListener("change", checkSpeed);
    }
    const speedInterval = setInterval(checkSpeed, 12000);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      if (conn) conn.removeEventListener("change", checkSpeed);
      clearInterval(speedInterval);
    };
  }, []);

  const config = {
    offline: {
      bg: "bg-error/10 border-error/20",
      text: "text-error",
      bar: "bg-error",
      message: "No internet connection. Operating offline.",
      icon: <WifiOff className="w-4.5 h-4.5 text-error shrink-0" />,
    },
    unstable: {
      bg: "bg-warning/10 border-warning/20",
      text: "text-warning",
      bar: "bg-warning",
      message: "Unstable connection detected. Pages might load slowly.",
      icon: <WifiOff className="w-4.5 h-4.5 text-warning animate-pulse shrink-0" />,
    },
    stable: {
      bg: "bg-success/10 border-success/20",
      text: "text-success",
      bar: "bg-success",
      message: "Connection restored. Back online!",
      icon: <Wifi className="w-4.5 h-4.5 text-success shrink-0" />,
    },
  };

  return (
    <AnimatePresence>
      {status !== "none" && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          className={`mx-3 md:mx-7 lg:mx-8 mt-3 px-3 md:px-4 py-2.5 rounded-xl border flex items-center gap-3 relative overflow-hidden transition-all duration-300 ${config[status].bg}`}
        >
          <div className={`absolute top-0 left-0 bottom-0 w-1 ${config[status].bar}`} />
          {config[status].icon}
          <p className={`text-[12px] font-semibold ${config[status].text}`}>{config[status].message}</p>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function BadgeMilestonePopup() {
  const { user } = useAuth();
  const [newBadge, setNewBadge] = useState<string | null>(null);
  const [showPopup, setShowPopup] = useState(false);
  const previous = useRef<{ uid: string; badges: string[] } | null>(null);
  const expire = useRef<number | undefined>(undefined);
  useEffect(() => {
    const last = previous.current;
    if (!user) {
      previous.current = null;
      return;
    }
    const badges = user.badges || [];
    previous.current = { uid: user.uid, badges };
    if (last?.uid !== user.uid) return;
    const earned = badges.find((b) => !last.badges.includes(b));
    if (!earned) return;
    const frame = requestAnimationFrame(() => {
      setNewBadge(earned);
      setShowPopup(true);
      clearTimeout(expire.current);
      expire.current = window.setTimeout(() => setShowPopup(false), 6000);
    });
    return () => cancelAnimationFrame(frame);
  }, [user]);
  useEffect(() => () => clearTimeout(expire.current), []);

  if (!showPopup || !newBadge) return null;

  const details = BADGE_DATA[newBadge] || {
    emoji: "🏆",
    name: newBadge.replace("_", " "),
    desc: "Earning milestone reached!",
    color: "#5B52F2",
    rgb: "91,82,242",
  };

  return (
    <AnimatePresence>
      {showPopup && (
        <motion.div
          initial={{ opacity: 0, scale: 0.9, y: 50 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 30 }}
          className="fixed bottom-20 md:bottom-6 right-4 md:right-8 z-[200] max-w-[320px] w-[calc(100vw-2rem)] rounded-2xl border p-4 shadow-[0_20px_50px_rgba(0,0,0,0.5)] backdrop-blur-md overflow-hidden bg-bg-surface-2"
          style={{
            borderColor: `rgba(${details.rgb}, 0.3)`,
            boxShadow: `0 10px 40px rgba(${details.rgb}, 0.15)`,
          }}
        >
          {/* Top highlight bar */}
          <div className="absolute top-0 left-0 right-0 h-1" style={{ backgroundColor: details.color }} />

          <div className="flex items-start gap-3">
            <div
              className="w-12 h-12 rounded-xl flex items-center justify-center text-2xl shrink-0"
              style={{ backgroundColor: `rgba(${details.rgb}, 0.15)` }}
            >
              {details.emoji}
            </div>
            <div className="flex-1 min-w-0">
              <span
                className="text-[11px] font-bold tracking-[1.5px] uppercase"
                style={{ color: details.color }}
              >
                Milestone Reached!
              </span>
              <h4 className="text-sm font-black text-text-primary mt-0.5 truncate">{details.name}</h4>
              <p className="text-xs text-text-secondary mt-1">{details.desc}</p>
            </div>
            <button
              aria-label="Dismiss badge"
              onClick={() => setShowPopup(false)}
              className="text-text-muted hover:text-text-primary transition-colors text-lg font-bold leading-none -mt-1 cursor-pointer"
            >
              &times;
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

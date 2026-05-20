"use client";
import { useState, useEffect } from "react";
import { usePathname } from "next/navigation";
import TopNav from "@/components/layout/TopNav";
import Sidebar from "@/components/layout/Sidebar";
import BottomTabBar from "@/components/layout/BottomTabBar";
import LandingNav from "@/components/landing/LandingNav";
import { useAuth } from "@/hooks/useAuth";
import { ShieldAlert, Download, Wifi, WifiOff, Trophy } from "lucide-react";
import { usePWAInstall } from "@/hooks/usePWAInstall";
import { motion, AnimatePresence } from "motion/react";

export default function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, loading } = useAuth();
  const pathname = usePathname();
  const isLoggedIn = !!user;
  const isPending = user && user.approvalStatus !== "approved";

  useEffect(() => {
    if (typeof window !== "undefined" && "serviceWorker" in navigator) {
      window.addEventListener("load", () => {
        navigator.serviceWorker.register("/firebase-messaging-sw.js")
          .then((reg) => console.log("PWA Service Worker registered: ", reg.scope))
          .catch((err) => console.error("PWA Service Worker registration failed: ", err));
      });
    }
  }, []);

  // While auth is loading, show a minimal shell to avoid flicker
  if (loading) {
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
        <main className="flex-1 pt-[68px]">
          <div className="px-4 md:px-7 lg:px-8 py-0">
            {children}
          </div>
        </main>
      </div>
    );
  }

  // ─── Authenticated: full shell with TopNav + Sidebar + BottomTabBar ───
  return (
    <div className="flex flex-col min-h-screen overflow-x-hidden">
      <TopNav />
      <div className="flex flex-1 overflow-x-hidden pt-[var(--nav-height)]">
        <Sidebar />
        <main className="flex-1 md:ml-[var(--sidebar-width)] pb-[calc(var(--nav-height)+env(safe-area-inset-bottom))] md:pb-0 relative min-h-[calc(100vh-var(--nav-height))] overflow-x-hidden min-w-0">
          
          <FCMPermissionBanner />
          <PWAInstallBanner />
          <ConnectivityBanner />
          <BadgeMilestonePopup />

          {/* Pending user FOMO banner */}
          {isPending && (
            <div className="mx-3 md:mx-7 lg:mx-8 mt-3 px-3 md:px-4 py-3 rounded-xl bg-[rgba(245,158,11,0.08)] border border-[rgba(245,158,11,0.2)] flex items-center gap-3">
              <ShieldAlert className="w-5 h-5 text-[#F59E0B] shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="text-[13px] font-semibold text-[#FCD34D]">Account verification pending</p>
                <p className="text-[11px] text-text-muted mt-0.5">You can browse everything, but some actions are locked until your account is approved.</p>
              </div>
            </div>
          )}

          <GlobalAnnouncementBanner />
          <GlobalAdvertBanner />
          <div className="px-3 md:px-7 lg:px-8 py-0">
            {children}
          </div>
        </main>
      </div>
      <BottomTabBar />
    </div>
  );
}

function FCMPermissionBanner() {
  const { permission, requestPermissionAndGetToken } = require("@/hooks/useFCM").useFCM();
  const [dismissed, setDismissed] = useState(false);

  if (permission === 'granted' || permission === 'denied' || dismissed) {
    return null;
  }

  return (
    <div className="mx-3 md:mx-7 lg:mx-8 mt-3 px-3 md:px-4 py-3 rounded-xl bg-brand/10 border border-brand/20 flex items-start gap-3">
      <div className="flex-1 min-w-0">
        <p className="text-[13px] font-semibold text-brand-light">Enable Push Notifications</p>
        <p className="text-[11px] text-text-muted mt-0.5">Stay updated when people comment on your posts or upload new documents.</p>
      </div>
      <div className="flex gap-2">
        <button 
          onClick={() => setDismissed(true)}
          className="px-3 py-1.5 rounded-lg text-xs font-semibold text-text-muted hover:bg-white/5 transition-colors"
        >
          Later
        </button>
        <button 
          onClick={() => requestPermissionAndGetToken()}
          className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-brand text-white hover:bg-brand-light transition-colors"
        >
          Enable
        </button>
      </div>
    </div>
  );
}

function PWAInstallBanner() {
  const { isInstallable, installApp } = usePWAInstall();
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const isDismissed = localStorage.getItem("esutsphere_pwa_dismissed") === "true";
    if (isDismissed) {
      setDismissed(true);
    }
  }, []);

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
    <div className="mx-3 md:mx-7 lg:mx-8 mt-3 px-3 md:px-4 py-3 rounded-xl bg-cyan/[0.08] border border-cyan/20 flex items-start sm:items-center gap-3 relative overflow-hidden">
      <div className="absolute top-0 left-0 bottom-0 w-1 bg-cyan" />
      <img src="/logo.png" alt="ESUTSphere Logo" className="w-9 h-9 rounded-full object-cover shrink-0 border border-white/10" />
      <div className="flex-1 min-w-0">
        <p className="text-[13px] font-semibold text-cyan flex items-center gap-1.5">
          <Download className="w-3.5 h-3.5" /> Install ESUTSphere Web App
        </p>
        <p className="text-[11px] text-text-muted mt-0.5">Access class updates, notes, and peer chat directly from your home screen with a full app vibe!</p>
      </div>
      <div className="flex gap-2 shrink-0">
        <button 
          onClick={handleDismiss}
          className="px-3 py-1.5 rounded-lg text-xs font-semibold text-text-muted hover:bg-white/5 transition-colors"
        >
          Later
        </button>
        <button 
          onClick={handleInstall}
          className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-cyan text-bg-base hover:bg-cyan-light transition-colors"
        >
          Install
        </button>
      </div>
    </div>
  );
}

function GlobalAnnouncementBanner() {
  const [announcement, setAnnouncement] = useState("");
  
  useEffect(() => {
    let unsub = () => {};
    import("firebase/firestore").then(({ doc, onSnapshot }) => {
      import("@/lib/firebase").then(({ db }) => {
        unsub = onSnapshot(doc(db, "settings", "global"), (snap) => {
          if (snap.exists()) {
            setAnnouncement(snap.data().announcement || "");
          }
        });
      });
    });
    return () => unsub();
  }, []);

  if (!announcement) return null;

  return (
    <div className="mx-3 md:mx-7 lg:mx-8 mt-3 px-3 md:px-4 py-3 rounded-xl bg-[rgba(124,58,237,0.1)] border border-[rgba(124,58,237,0.2)] flex items-center gap-3 relative overflow-hidden">
      <div className="absolute top-0 left-0 bottom-0 w-1 bg-brand" />
      <div className="w-8 h-8 rounded-full bg-brand/20 flex items-center justify-center shrink-0">
        <span className="text-lg">📢</span>
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-[13px] font-bold text-text-primary">Announcement from Admin</p>
        <p className="text-[12px] text-text-muted mt-0.5 whitespace-pre-wrap">{announcement}</p>
      </div>
    </div>
  );
}

function GlobalAdvertBanner() {
  const [advert, setAdvert] = useState<{ image: string; link: string; show: boolean } | null>(null);
  const [dismissed, setDismissed] = useState(true); // default true to avoid hydration mismatch

  useEffect(() => {
    // Check localStorage
    const lastDismissed = localStorage.getItem("esutsphere_advert_dismissed");
    if (lastDismissed) {
      const timeSinceDismissed = Date.now() - parseInt(lastDismissed, 10);
      if (timeSinceDismissed < 6 * 60 * 60 * 1000) { // 6 hours
        return;
      }
    }
    setDismissed(false);

    let unsub = () => {};
    import("firebase/firestore").then(({ doc, onSnapshot }) => {
      import("@/lib/firebase").then(({ db }) => {
        unsub = onSnapshot(doc(db, "settings", "global"), (snap) => {
          if (snap.exists()) {
            const data = snap.data();
            setAdvert({
              image: data.advertImage || "",
              link: data.advertLink || "",
              show: data.showAdvert || false
            });
          }
        });
      });
    });
    return () => unsub();
  }, []);

  if (dismissed || !advert?.show || !advert?.image) return null;

  const handleDismiss = () => {
    localStorage.setItem("esutsphere_advert_dismissed", Date.now().toString());
    setDismissed(true);
  };

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div 
        className="relative bg-bg-surface w-full max-w-[500px] rounded-2xl overflow-hidden shadow-2xl border border-white/10 animate-in fade-in zoom-in duration-300"
      >
        <button 
          onClick={handleDismiss}
          className="absolute top-3 right-3 w-8 h-8 rounded-full bg-black/50 text-white flex items-center justify-center hover:bg-black/70 transition-colors z-10"
        >
          <span className="text-xl leading-none -mt-[2px]">&times;</span>
        </button>
        <a href={advert.link || "#"} target={advert.link ? "_blank" : "_self"} rel="noreferrer" className={`block w-full group ${advert.link ? "cursor-pointer" : "cursor-default"}`} onClick={e => { if(!advert.link) e.preventDefault(); }}>
          <img src={advert.image} alt="Advertisement" className="w-full h-auto object-cover max-h-[70vh] group-hover:scale-[1.02] transition-transform duration-500" />
        </a>
      </div>
    </div>
  );
}

const BADGE_DATA: Record<string, { emoji: string; name: string; desc: string; color: string; rgb: string }> = {
  top_contributor: { emoji: "🏆", name: "Top Contributor", desc: "Uploaded 50+ documents", color: "#F59E0B", rgb: "245,158,11" },
  note_legend:     { emoji: "📝", name: "Note Legend", desc: "500+ downloads on notes", color: "#A855F7", rgb: "168,85,247" },
  research_king:   { emoji: "🔬", name: "Research King", desc: "10+ research papers", color: "#06B6D4", rgb: "6,182,212" },
  popular:         { emoji: "⭐", name: "Popular", desc: "1000+ followers", color: "#EC4899", rgb: "236,72,153" },
  viral_content:   { emoji: "🔥", name: "Viral Content", desc: "Post reached 5000+ views", color: "#F97316", rgb: "249,115,22" },
  consistent:      { emoji: "📅", name: "Consistent", desc: "Active 30 days straight", color: "#10B981", rgb: "16,185,129" },
};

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

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    // Initial check
    if (!navigator.onLine) {
      setStatus("offline");
    }

    // Unstable connection detection
    const conn = (navigator as any).connection || (navigator as any).mozConnection || (navigator as any).webkitConnection;
    const checkSpeed = () => {
      if (navigator.onLine) {
        if (conn && (conn.saveData || conn.effectiveType === '2g' || conn.effectiveType === 'slow-2g' || conn.rtt > 1200)) {
          setStatus("unstable");
        } else if (status === "unstable") {
          setStatus("stable");
          setTimeout(() => setStatus("none"), 4000);
        }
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
      icon: <WifiOff className="w-4.5 h-4.5 text-error shrink-0" />
    },
    unstable: {
      bg: "bg-warning/10 border-warning/20",
      text: "text-warning",
      bar: "bg-warning",
      message: "Unstable connection detected. Pages might load slowly.",
      icon: <WifiOff className="w-4.5 h-4.5 text-warning animate-pulse shrink-0" />
    },
    stable: {
      bg: "bg-success/10 border-success/20",
      text: "text-success",
      bar: "bg-success",
      message: "Connection restored. Back online!",
      icon: <Wifi className="w-4.5 h-4.5 text-success shrink-0" />
    }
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
  const prevBadgesRef = useState<string[]>([]);

  useEffect(() => {
    if (!user) {
      prevBadgesRef[1]([]);
      return;
    }
    const currentBadges = user.badges || [];
    const prevBadges = prevBadgesRef[0];

    // Trigger popup when new badge is added dynamically during the session
    if (prevBadges.length > 0 && currentBadges.length > prevBadges.length) {
      const newlyEarned = currentBadges.filter(b => !prevBadges.includes(b));
      if (newlyEarned.length > 0) {
        setNewBadge(newlyEarned[0]);
        setShowPopup(true);
        const timer = setTimeout(() => {
          setShowPopup(false);
        }, 6000);
        return () => clearTimeout(timer);
      }
    }

    prevBadgesRef[1](currentBadges);
  }, [user?.badges]);

  if (!showPopup || !newBadge) return null;

  const details = BADGE_DATA[newBadge] || { emoji: "🏆", name: newBadge.replace("_", " "), desc: "Earning milestone reached!", color: "#7C3AED", rgb: "124,58,237" };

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
            boxShadow: `0 10px 40px rgba(${details.rgb}, 0.15)`
          }}
        >
          {/* Top highlight bar */}
          <div className="absolute top-0 left-0 right-0 h-1" style={{ backgroundColor: details.color }} />
          
          <div className="flex items-start gap-3">
            <div className="w-12 h-12 rounded-xl flex items-center justify-center text-2xl shrink-0" style={{ backgroundColor: `rgba(${details.rgb}, 0.15)` }}>
              {details.emoji}
            </div>
            <div className="flex-1 min-w-0">
              <span className="text-[10px] font-bold tracking-[1.5px] uppercase" style={{ color: details.color }}>
                Milestone Reached!
              </span>
              <h4 className="text-sm font-black text-text-primary mt-0.5 truncate">{details.name}</h4>
              <p className="text-xs text-text-secondary mt-1">{details.desc}</p>
            </div>
            <button 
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

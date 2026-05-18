"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, BookOpen, Plus, Bell, Compass } from "lucide-react";
import { useUnreadNotifications } from "@/hooks/useUnreadNotifications";

const TABS = [
  { label: "Home", href: "/feed", icon: Home },
  { label: "Blog", href: "/blog", icon: BookOpen },
  { label: "Upload", href: "/library", icon: Plus, isFab: true },
  { label: "Alerts", href: "/notifications", icon: Bell },
  { label: "Explore", href: "/explore", icon: Compass },
];

export default function BottomTabBar() {
  const pathname = usePathname();
  const unreadCount = useUnreadNotifications();

  return (
    <div
      className="fixed bottom-0 left-0 right-0 z-[100] h-[var(--nav-height)] flex md:hidden items-center justify-around px-2"
      style={{
        background: "rgba(12,12,22,0.97)",
        backdropFilter: "blur(20px)",
        WebkitBackdropFilter: "blur(20px)",
        borderTop: "1px solid rgba(255,255,255,0.08)",
        paddingBottom: "env(safe-area-inset-bottom)",
      }}
    >
      {TABS.map((tab) => {
        const Icon = tab.icon;
        const isActive = !tab.isFab && (pathname === tab.href || (tab.href !== "/" && pathname.startsWith(tab.href)));

        if (tab.isFab) {
          return (
            <Link
              key="fab"
              href={tab.href}
              className="relative -top-[20px] w-[50px] h-[50px] rounded-full bg-[linear-gradient(135deg,#7C3AED,#06B6D4)] text-white shadow-[0_6px_20px_rgba(124,58,237,0.5)] flex items-center justify-center transition-transform active:scale-[0.92] border-4 border-bg-base"
              style={{ marginBottom: "8px" }}
            >
              <Icon className="w-6 h-6" />
            </Link>
          );
        }

        return (
          <Link
            key={tab.href}
            href={tab.href}
            className={`flex flex-col items-center justify-center gap-1 flex-1 h-full transition-colors relative ${
              isActive ? "text-brand-light" : "text-text-disabled"
            }`}
          >
            <div className="relative">
              <Icon className="w-5 h-5" />
              {tab.label === "Alerts" && unreadCount > 0 && (
                <span
                  className="absolute -top-[5px] -right-[5px] min-w-[15px] h-[15px] px-[3px] rounded-full bg-brand border-2 border-[#0c0c16] flex items-center justify-center text-[8px] font-bold text-white shadow-sm"
                  style={{ animation: "pop-in 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275)" }}
                >
                  {unreadCount > 99 ? '99+' : unreadCount}
                </span>
              )}
            </div>
            <span className="text-[10px] font-semibold uppercase tracking-[0.3px]">{tab.label}</span>
          </Link>
        );
      })}
    </div>
  );
}

"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import {
  LayoutDashboard, Users, Clock, FileText, BookOpen, Flag,
  Settings, ArrowLeft, Shield, ChevronRight, Loader2,
  CheckCircle, ClipboardList, Menu, X,
} from "lucide-react";

type NavItem = { label: string; href: string; icon: typeof LayoutDashboard; badge?: "amber" | "red" } | { section: string };

const SUPER_ADMIN_NAV: NavItem[] = [
  { label: "Overview", href: "/admin", icon: LayoutDashboard },
  { section: "USERS" },
  { label: "All Users", href: "/admin/users", icon: Users },
  { label: "Pending Approvals", href: "/admin/approvals", icon: Clock, badge: "amber" },
  { section: "CONTENT" },
  { label: "Documents", href: "/admin/content", icon: FileText },
  { label: "Blog Posts", href: "/admin/content?tab=posts", icon: BookOpen },
  { label: "Reports", href: "/admin/reports", icon: Flag, badge: "red" },
  { section: "PLATFORM" },
  { label: "Site Settings", href: "/admin/settings", icon: Settings },
];

const CLASS_ADMIN_NAV: NavItem[] = [
  { label: "Overview", href: "/class-admin", icon: ClipboardList },
  { section: "MANAGE" },
  { label: "Pending Approvals", href: "/class-admin/approvals", icon: CheckCircle, badge: "amber" },
  { label: "My Class", href: "/class-admin/class", icon: Users },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [pendingCount, setPendingCount] = useState(0);
  const [reportCount, setReportCount] = useState(0);
  const [classPendingCount, setClassPendingCount] = useState(0);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  const isSuperAdmin = user?.role === "super_admin";
  const isClassAdmin = user?.role === "class_admin";
  const isAdminRoute = pathname.startsWith("/admin");
  const isClassAdminRoute = pathname.startsWith("/class-admin");

  // Determine which nav to show
  const activeNav = isClassAdminRoute ? CLASS_ADMIN_NAV : SUPER_ADMIN_NAV;
  const panelLabel = isClassAdminRoute ? "📋 Class Admin" : "⚡ Super Admin";
  const panelColor = isClassAdminRoute
    ? { bg: "rgba(245,158,11,0.10)", border: "1px solid rgba(245,158,11,0.2)", text: "#F59E0B", accent: "#FCD34D" }
    : { bg: "rgba(124,58,237,0.10)", border: "1px solid rgba(124,58,237,0.2)", text: "#A855F7", accent: "#A855F7" };

  useEffect(() => {
    if (loading) return;
    if (!user) { router.push("/login"); return; }
    if (!["super_admin", "class_admin"].includes(user.role || "")) {
      router.push("/forbidden");
      return;
    }
    // Super admin routes require super_admin role
    if (isAdminRoute && user.role !== "super_admin") {
      router.push("/forbidden");
      return;
    }
    // Class admin routes allow both class_admin and super_admin
  }, [user, loading, isAdminRoute, router]);

  // Fetch counts for badges
  useEffect(() => {
    if (!user) return;

    if (isSuperAdmin) {
      import("@/lib/admin").then(({ getAdminStats }) => {
        getAdminStats().then((stats) => {
          setPendingCount(stats.pendingApprovals);
          setReportCount(stats.pendingReports);
        });
      });
    }

    if ((isClassAdmin || isSuperAdmin) && user.classAdminDept && user.classAdminLevel) {
      import("@/lib/admin").then(({ getClassAdminPending }) => {
        getClassAdminPending(user.classAdminDept!, user.classAdminLevel!).then((users) => {
          setClassPendingCount(users.length);
        });
      });
    }
  }, [user, isSuperAdmin, isClassAdmin]);

  if (loading) {
    return (
      <div className="min-h-screen bg-bg-base flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="w-8 h-8 text-brand animate-spin" />
          <p className="text-sm text-text-muted">Loading admin panel...</p>
        </div>
      </div>
    );
  }

  if (!user || (!isSuperAdmin && !isClassAdmin)) return null;

  const getBadgeValue = (badge?: "amber" | "red") => {
    if (!badge) return 0;
    if (isClassAdminRoute) return badge === "amber" ? classPendingCount : 0;
    return badge === "amber" ? pendingCount : badge === "red" ? reportCount : 0;
  };

  return (
    <div className="min-h-screen bg-bg-base">
      {/* Admin Top Bar */}
      <header
        className="sticky top-0 z-[100] h-16 w-full px-4 md:px-6 flex items-center gap-3"
        style={{
          background: "rgba(8,8,16,0.92)",
          backdropFilter: "blur(20px)",
          WebkitBackdropFilter: "blur(20px)",
          borderBottom: "1px solid rgba(255,255,255,0.07)",
        }}
      >
        {/* Mobile Hamburger Toggle */}
        <button
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          className="p-1.5 -ml-1 rounded-lg text-text-muted hover:text-text-primary hover:bg-white/5 md:hidden transition-colors"
          aria-label="Toggle Navigation Menu"
        >
          {mobileMenuOpen ? <X className="w-5.5 h-5.5" /> : <Menu className="w-5.5 h-5.5" />}
        </button>

        <Link href="/feed" className="flex items-center gap-2 shrink-0">
          <img src="/logo.png" alt="ESUTSphere" className="w-[28px] h-[28px] rounded-full object-cover" />
          <span className="text-[14px] font-bold text-text-primary hidden xs:block">ESUTSphere</span>
        </Link>

        <div className="flex items-center gap-1 ml-1 sm:ml-2">
          <ChevronRight className="w-3 h-3 text-text-disabled" />
          <span
            className="text-[11px] sm:text-[12px] font-bold px-2 py-0.5 sm:py-1 rounded-md"
            style={{ background: panelColor.bg, border: panelColor.border, color: panelColor.text }}
          >
            {panelLabel}
          </span>
        </div>

        <div className="ml-auto flex items-center gap-2.5">
          {/* If super admin is on class-admin pages, show link to admin panel */}
          {isSuperAdmin && isClassAdminRoute && (
            <Link
              href="/admin"
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[12px] font-medium transition-all"
              style={{ background: "rgba(124,58,237,0.08)", border: "1px solid rgba(124,58,237,0.15)", color: "#A855F7" }}
            >
              <Shield className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Admin Panel</span>
            </Link>
          )}
          <Link
            href="/feed"
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[12px] font-medium text-text-muted hover:bg-white/[0.05] hover:text-text-secondary transition-all"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Back to Feed</span>
          </Link>
          <img
            src={user.profilePicture || `https://api.dicebear.com/7.x/avataaars/svg?seed=${user.username || "admin"}`}
            alt={user.displayName || "Admin"}
            className="w-7 h-7 sm:w-8 sm:h-8 rounded-full border-2 border-brand/30 object-cover shrink-0"
          />
        </div>
      </header>

      <div className="flex">
        {/* Admin Sidebar */}
        <aside
          className="hidden md:flex flex-col w-[240px] shrink-0 sticky top-16 h-[calc(100vh-64px)] overflow-y-auto py-4 px-3"
          style={{
            background: "#080C14",
            borderRight: "1px solid rgba(255,255,255,0.06)",
          }}
        >
          {/* Brand Strip */}
          <div
            className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-[10px] mb-4"
            style={{ background: panelColor.bg, border: panelColor.border }}
          >
            <div
              className="w-8 h-8 rounded-lg flex items-center justify-center text-[14px]"
              style={{ background: isClassAdminRoute ? "rgba(245,158,11,0.2)" : "rgba(124,58,237,0.2)" }}
            >
              <Shield className="w-4 h-4" style={{ color: panelColor.accent }} />
            </div>
            <div>
              <p className="text-[13px] font-bold" style={{ color: panelColor.accent }}>
                {isClassAdminRoute ? "Class Admin" : "Admin Panel"}
              </p>
              <p className="text-[10px] text-text-disabled">
                {isClassAdminRoute && user.classAdminDept
                  ? `${user.classAdminDept} · ${user.classAdminLevel}`
                  : "ESUTSphere v2.0"
                }
              </p>
            </div>
          </div>

          {/* Nav Items */}
          <nav className="flex flex-col gap-0.5 flex-1">
            {activeNav.map((item, i) => {
              if ("section" in item) {
                return (
                  <span
                    key={`section-${i}`}
                    className="block text-[10px] font-bold text-text-disabled uppercase tracking-[1px] px-3 pt-4 pb-1.5"
                  >
                    {item.section}
                  </span>
                );
              }

              const Icon = item.icon;
              const isActive = item.href.includes("?")
                ? pathname + (typeof window !== "undefined" ? window.location.search : "") === item.href
                : pathname === item.href;
              const badgeValue = getBadgeValue(item.badge);
              const activeColor = isClassAdminRoute ? "bg-warning/[0.14] text-warning" : "bg-brand/[0.14] text-brand-light";
              const activeBar = isClassAdminRoute ? "bg-warning" : "bg-brand";

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-[11px] px-3 py-[10px] rounded-[9px] text-[13px] font-medium transition-all duration-150 relative ${
                    isActive
                      ? `${activeColor} font-semibold`
                      : item.badge === "red"
                      ? "text-text-muted hover:bg-error/[0.08] hover:text-error"
                      : "text-text-muted hover:bg-white/[0.05] hover:text-text-secondary"
                  }`}
                >
                  {isActive && (
                    <span className={`absolute left-0 top-[20%] bottom-[20%] w-[3px] rounded-r-[3px] ${activeBar}`} />
                  )}
                  <Icon className="w-[16px] h-[16px] shrink-0" />
                  <span className="flex-1">{item.label}</span>
                  {item.badge && badgeValue > 0 && (
                    <span
                      className={`min-w-[20px] h-5 rounded-full text-[11px] font-bold flex items-center justify-center px-1.5 ${
                        item.badge === "amber"
                          ? "bg-warning/20 text-warning"
                          : "bg-error/20 text-error"
                      }`}
                    >
                      {badgeValue}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>

          {/* Bottom: Back to Feed */}
          <div className="mt-auto pt-3 border-t border-white/[0.06]">
            <Link
              href="/feed"
              className="flex items-center gap-2 px-3 py-2.5 rounded-[9px] text-[13px] font-medium text-text-disabled hover:bg-white/[0.04] hover:text-text-muted transition-all"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              ← Back to My Feed
            </Link>
          </div>
        </aside>

        {/* Mobile Drawer Overlay */}
        {mobileMenuOpen && (
          <div
            className="fixed inset-0 z-[140] md:hidden bg-black/60 backdrop-blur-xs transition-opacity duration-300"
            onClick={() => setMobileMenuOpen(false)}
          />
        )}

        {/* Mobile Side Drawer */}
        <aside
          className={`fixed top-16 bottom-0 left-0 z-[150] w-[260px] md:hidden flex flex-col py-4 px-3 transform transition-transform duration-300 ease-out border-r border-white/[0.06] ${
            mobileMenuOpen ? "translate-x-0" : "-translate-x-full"
          }`}
          style={{
            background: "#080C14",
          }}
        >
          {/* Brand Strip */}
          <div
            className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-[10px] mb-4"
            style={{ background: panelColor.bg, border: panelColor.border }}
          >
            <div
              className="w-8 h-8 rounded-lg flex items-center justify-center text-[14px]"
              style={{ background: isClassAdminRoute ? "rgba(245,158,11,0.2)" : "rgba(124,58,237,0.2)" }}
            >
              <Shield className="w-4 h-4" style={{ color: panelColor.accent }} />
            </div>
            <div>
              <p className="text-[13px] font-bold" style={{ color: panelColor.accent }}>
                {isClassAdminRoute ? "Class Admin" : "Admin Panel"}
              </p>
              <p className="text-[10px] text-text-disabled">
                {isClassAdminRoute && user.classAdminDept
                  ? `${user.classAdminDept} · ${user.classAdminLevel}`
                  : "ESUTSphere v2.0"
                }
              </p>
            </div>
          </div>

          {/* Nav Items */}
          <nav className="flex flex-col gap-0.5 flex-1 overflow-y-auto">
            {activeNav.map((item, i) => {
              if ("section" in item) {
                return (
                  <span
                    key={`mobile-section-${i}`}
                    className="block text-[10px] font-bold text-text-disabled uppercase tracking-[1px] px-3 pt-4 pb-1.5"
                  >
                    {item.section}
                  </span>
                );
              }

              const Icon = item.icon;
              const isActive = item.href.includes("?")
                ? pathname + (typeof window !== "undefined" ? window.location.search : "") === item.href
                : pathname === item.href;
              const badgeValue = getBadgeValue(item.badge);
              const activeColor = isClassAdminRoute ? "bg-warning/[0.14] text-warning" : "bg-brand/[0.14] text-brand-light";
              const activeBar = isClassAdminRoute ? "bg-warning" : "bg-brand";

              return (
                <Link
                  key={`mobile-${item.href}`}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center gap-[11px] px-3 py-[10px] rounded-[9px] text-[13px] font-medium transition-all duration-150 relative ${
                    isActive
                      ? `${activeColor} font-semibold`
                      : item.badge === "red"
                      ? "text-text-muted hover:bg-error/[0.08] hover:text-error"
                      : "text-text-muted hover:bg-white/[0.05] hover:text-text-secondary"
                  }`}
                >
                  {isActive && (
                    <span className={`absolute left-0 top-[20%] bottom-[20%] w-[3px] rounded-r-[3px] ${activeBar}`} />
                  )}
                  <Icon className="w-[16px] h-[16px] shrink-0" />
                  <span className="flex-1">{item.label}</span>
                  {item.badge && badgeValue > 0 && (
                    <span
                      className={`min-w-[20px] h-5 rounded-full text-[11px] font-bold flex items-center justify-center px-1.5 ${
                        item.badge === "amber"
                          ? "bg-warning/20 text-warning"
                          : "bg-error/20 text-error"
                      }`}
                    >
                      {badgeValue}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>

          {/* Bottom: Back to Feed */}
          <div className="mt-auto pt-3 border-t border-white/[0.06]">
            <Link
              href="/feed"
              className="flex items-center gap-2 px-3 py-2.5 rounded-[9px] text-[13px] font-medium text-text-disabled hover:bg-white/[0.04] hover:text-text-muted transition-all"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              ← Back to My Feed
            </Link>
          </div>
        </aside>

        {/* Main Content */}
        <main className="flex-1 px-4 sm:px-6 lg:px-9 py-7 max-w-[1400px] overflow-x-hidden">
          {children}
        </main>
      </div>
    </div>
  );
}

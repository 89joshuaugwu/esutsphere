"use client";
import { Person, Sheet } from "@/components/ui/Workspace";
import { useEffect, useState, Suspense } from "react";
import Link from "next/link";
import Logo from "@/components/ui/Logo";
import { ThemeButton } from "@/hooks/useTheme";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import {
  LayoutDashboard,
  Users,
  Clock,
  FileText,
  BookOpen,
  Flag,
  Settings,
  ArrowLeft,
  Shield,
  MessagesSquare,
  Loader2,
  CheckCircle,
  ClipboardList,
  Menu,
} from "lucide-react";

type NavItem =
  | { label: string; href: string; icon: typeof LayoutDashboard; badge?: "amber" | "red" }
  | { section: string };

const SUPER_ADMIN_NAV: NavItem[] = [
  { label: "Overview", href: "/admin", icon: LayoutDashboard },
  { section: "USERS" },
  { label: "All users", href: "/admin/users", icon: Users },
  { label: "Approvals", href: "/admin/approvals", icon: Clock, badge: "amber" },
  { section: "CONTENT" },
  { label: "Documents", href: "/admin/content", icon: FileText },
  { label: "Blog posts", href: "/admin/content?tab=posts", icon: BookOpen },
  { label: "Feed posts", href: "/admin/content?tab=feed", icon: MessagesSquare },
  { label: "Reports", href: "/admin/reports", icon: Flag, badge: "red" },
  { section: "PLATFORM" },
  { label: "Settings", href: "/admin/settings", icon: Settings },
];

const CLASS_ADMIN_NAV: NavItem[] = [
  { label: "Overview", href: "/class-admin", icon: ClipboardList },
  { section: "MANAGE" },
  { label: "Approvals", href: "/class-admin/approvals", icon: CheckCircle, badge: "amber" },
  { label: "Class list", href: "/class-admin/class", icon: Users },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [pendingCount, setPendingCount] = useState(0);
  const [reportCount, setReportCount] = useState(0);
  const [classPendingCount, setClassPendingCount] = useState(0);
  const [openRoute, setOpenRoute] = useState<string | null>(null);
  const mobileMenuOpen = openRoute === pathname;
  const setMobileMenuOpen = (open: boolean) => setOpenRoute(open ? pathname : null);

  const isSuperAdmin = user?.role === "super_admin";
  const isClassAdmin = user?.role === "class_admin";
  const isAdminRoute = pathname.startsWith("/admin");
  const isClassAdminRoute = pathname.startsWith("/class-admin");

  // Determine which nav to show
  const activeNav = isClassAdminRoute ? CLASS_ADMIN_NAV : SUPER_ADMIN_NAV;
  const panelLabel = isClassAdminRoute ? "Class admin" : "Super admin";
  useEffect(() => {
    if (loading) return;
    if (!user) {
      router.push("/login");
      return;
    }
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
        getAdminStats()
          .then((stats) => {
            setPendingCount(stats.pendingApprovals);
            setReportCount(stats.pendingReports);
          })
          .catch(() => setPendingCount(0));
      });
    }

    if ((isClassAdmin || isSuperAdmin) && user.classAdminDept && user.classAdminLevel) {
      import("@/lib/admin").then(({ getClassAdminPending }) => {
        getClassAdminPending(user.classAdminDept!, user.classAdminLevel!)
          .then((users) => {
            setClassPendingCount(users.length);
          })
          .catch(() => setClassPendingCount(0));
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

  if (!user || (isAdminRoute ? !isSuperAdmin : !isClassAdmin && !isSuperAdmin)) return null;

  const getBadgeValue = (badge?: "amber" | "red") => {
    if (!badge) return 0;
    if (isClassAdminRoute) return badge === "amber" ? classPendingCount : 0;
    return badge === "amber" ? pendingCount : badge === "red" ? reportCount : 0;
  };

  const links = (
    <Suspense fallback={null}>
      <PanelLinks items={activeNav} count={getBadgeValue} close={() => setMobileMenuOpen(false)} />
    </Suspense>
  );
  const shortcuts = isAdminRoute
    ? [
        { href: "/admin", label: "Home", icon: LayoutDashboard },
        { href: "/admin/users", label: "Members", icon: Users },
        { href: "/admin/approvals", label: "Review", icon: CheckCircle },
        { href: "/admin/content", label: "Content", icon: FileText },
      ]
    : [
        { href: "/class-admin", label: "Overview", icon: LayoutDashboard },
        { href: "/class-admin/approvals", label: "Review", icon: CheckCircle },
        { href: "/class-admin/class", label: "Class list", icon: Users },
      ];
  return (
    <div className="workspace admin-space">
      <header className="ws-head">
        <button
          aria-label="Open admin navigation"
          aria-expanded={mobileMenuOpen}
          className="ws-circle panel-menu"
          onClick={() => setMobileMenuOpen(true)}
        >
          <Menu size={21} />
        </button>
        <Logo size="sm" href="/feed" />
        <span className="panel-label">
          <Shield size={16} />
          {panelLabel}
        </span>
        <div className="ws-actions">
          <ThemeButton />
          {isSuperAdmin && isClassAdminRoute && (
            <Link className="ws-circle" aria-label="Open administration" href="/admin">
              <Shield size={19} />
            </Link>
          )}
          <Link href="/feed" className="ws-btn soft">
            <ArrowLeft size={17} />
            Feed
          </Link>
        </div>
      </header>
      <aside className="ws-rail">
        <div className="ws-identity">
          <Person name={user.displayName || "Admin"} src={user.profilePicture} />
          <span>
            <strong>{user.displayName}</strong>
            <small>{panelLabel}</small>
          </span>
        </div>
        {links}
      </aside>
      {mobileMenuOpen && (
        <Sheet label={panelLabel} close={() => setMobileMenuOpen(false)}>
          {links}
        </Sheet>
      )}
      <main className="ws-main admin-work">{children}</main>
      <nav className="ws-bottom admin-tabs" aria-label="Admin shortcuts">
        {shortcuts.map(({ href, label, icon: Icon }) => (
          <Link href={href} key={href} aria-current={pathname === href ? "page" : undefined}>
            <Icon size={21} />
            {label}
          </Link>
        ))}
        {isAdminRoute && (
          <button
            aria-label="More admin tools"
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen(true)}
          >
            <Menu size={21} />
            More
          </button>
        )}
      </nav>
    </div>
  );
}

function PanelLinks({
  items,
  count,
  close,
}: {
  items: NavItem[];
  count: (badge?: "amber" | "red") => number;
  close: () => void;
}) {
  const path = usePathname(),
    tab = useSearchParams().get("tab");
  const current =
    path === "/admin/content" && (tab === "posts" || tab === "feed") ? path + "?tab=" + tab : path;
  return (
    <nav className="admin-links" aria-label="Administration">
      {items.map((item) => {
        if ("section" in item) return <h2 key={item.section}>{item.section}</h2>;
        const number = count(item.badge);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={close}
            aria-current={current === item.href ? "page" : undefined}
          >
            <item.icon size={18} />
            {item.label}
            {number > 0 && <b>{number}</b>}
          </Link>
        );
      })}
    </nav>
  );
}

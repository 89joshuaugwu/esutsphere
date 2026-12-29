"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  ChevronDown,
  Search,
  Settings,
  LogOut,
  UserRound,
  LayoutDashboard,
  Shield,
  PenLine,
  BookOpen,
} from "lucide-react";
import { ThemeButton } from "@/hooks/useTheme";
import { useAuth } from "@/hooks/useAuth";
import { useUnreadNotifications } from "@/hooks/useUnreadNotifications";
import Logo from "@/components/ui/Logo";
import { Person } from "@/components/ui/Workspace";

export default function TopNav() {
  const [open, setOpen] = useState(false);
  const area = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const { user, signOut } = useAuth();
  const unread = useUnreadNotifications();
  const router = useRouter();
  const path = usePathname();
  useEffect(() => {
    function outside(e: PointerEvent) {
      if (!area.current?.contains(e.target as Node)) setOpen(false);
    }
    function key(e: KeyboardEvent) {
      if (e.key === "Escape" && open) {
        setOpen(false);
        trigger.current?.focus();
      }
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        const search = document.getElementById("campus-query");
        if (search?.offsetWidth) search.focus();
        else router.push("/search");
      }
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", key);
    };
  }, [open, router]);
  if (!user) return null;
  const admin = user.role === "super_admin" ? "/admin" : user.role === "class_admin" ? "/class-admin" : "";
  return (
    <header className="ws-head">
      <Logo href="/feed" size="sm" />
      <form
        className="ws-find"
        action="/search"
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          const text = String(new FormData(e.currentTarget).get("q") || "").trim();
          if (text) router.push("/search?q=" + encodeURIComponent(text));
        }}
      >
        <Search size={18} />
        <input
          key={path}
          id="campus-query"
          name="q"
          type="search"
          aria-label="Search campus"
          placeholder="Search people, notes and posts"
          maxLength={120}
          required
        />
        <kbd>Ctrl K</kbd>
      </form>
      <div className="ws-actions">
        <Link href="/search" aria-label="Search campus" className="ws-circle mobile-find">
          <Search size={20} />
        </Link>
        <ThemeButton />
        <Link
          className="ws-circle ws-alert"
          href="/notifications"
          aria-label={`Notifications, ${unread} unread`}
        >
          <Bell size={20} />
          {unread > 0 && <sup>{unread > 99 ? "99+" : unread}</sup>}
        </Link>
        <div
          className="relative"
          ref={area}
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
          }}
        >
          <button
            className="account-key"
            aria-label="Account menu"
            aria-expanded={open}
            ref={trigger}
            onClick={() => setOpen(!open)}
          >
            <Person name={user.displayName || user.username} src={user.profilePicture} size={35} />
            <ChevronDown size={15} />
          </button>
          {open && (
            <nav className="account-card" aria-label="Account" onClick={() => setOpen(false)}>
              <div>
                <strong>{user.displayName}</strong>
                <p>@{user.username}</p>
              </div>
              <Link href={`/profile/${user.username}`}>
                <UserRound /> My profile
              </Link>
              <Link href="/dashboard">
                <LayoutDashboard />
                Dashboard
              </Link>
              <Link href="/blog/write">
                <PenLine /> Write an article
              </Link>
              <Link href="/dashboard?tab=bookmarks">
                <BookOpen />
                Saved resources
              </Link>
              <Link href="/dashboard?tab=settings">
                <Settings />
                Settings
              </Link>
              {admin && (
                <Link href={admin}>
                  <Shield />
                  Administration
                </Link>
              )}
              <button
                onClick={async () => {
                  await signOut();
                  router.replace("/login");
                }}
              >
                <LogOut />
                Sign out
              </button>
            </nav>
          )}
        </div>
      </div>
    </header>
  );
}

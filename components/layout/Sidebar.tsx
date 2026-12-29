"use client";
import Link from "next/link";
import { useAuth } from "@/hooks/useAuth";
import { usePathname, useSearchParams } from "next/navigation";
import {
  House,
  Compass,
  LibraryBig,
  Newspaper,
  Bell,
  LayoutDashboard,
  Settings,
  Bookmark,
  PenLine,
  Shield,
  Users,
  ClipboardCheck,
  UserRound,
  ArrowUpRight,
} from "lucide-react";
import { Person } from "@/components/ui/Workspace";

export const sections = [
  { label: "Feed", href: "/feed", icon: House },
  { label: "Explore", href: "/explore", icon: Compass },
  { label: "Library", href: "/library", icon: LibraryBig },
  { label: "Blog", href: "/blog", icon: Newspaper },
  { label: "Alerts", href: "/notifications", icon: Bell },
];
export default function Sidebar() {
  const { user } = useAuth(),
    path = usePathname(),
    query = useSearchParams();
  if (!user) return null;
  const profile = "/profile/" + user.username;
  const groups = [
    { name: "Campus", items: sections },
    {
      name: "Personal",
      items: [
        { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
        { label: "Bookmarks", href: "/dashboard?tab=bookmarks", icon: Bookmark },
        { label: "Profile", href: profile, icon: UserRound },
        { label: "Settings", href: "/dashboard?tab=settings", icon: Settings },
      ],
    },
    {
      name: "Manage",
      items:
        user.role === "class_admin"
          ? [
              { label: "Class overview", href: "/class-admin", icon: Shield },
              { label: "Approvals", href: "/class-admin/approvals", icon: ClipboardCheck },
              { label: "Class list", href: "/class-admin/class", icon: Users },
            ]
          : user.role === "super_admin"
            ? [{ label: "Administration", href: "/admin", icon: Shield }]
            : [],
    },
  ];
  const tab = query.get("tab");
  const current =
    path === "/dashboard" && (tab === "settings" || tab === "bookmarks") ? path + "?tab=" + tab : path;
  return (
    <aside className="ws-rail">
      <Link className="ws-identity" href={profile}>
        <Person name={user.displayName || user.username} src={user.profilePicture} size={40} />
        <span>
          <strong>{user.displayName}</strong>
          <small>{user.department || "@" + user.username}</small>
        </span>
      </Link>
      <nav aria-label="Campus navigation">
        {groups.map(
          (group) =>
            group.items.length > 0 && (
              <div key={group.name}>
                <h2>{group.name}</h2>
                {group.items.map(({ href, label, icon: Icon }) => (
                  <Link
                    key={href}
                    href={href}
                    aria-current={current === href || current.startsWith(href + "/") ? "page" : undefined}
                  >
                    <Icon size={19} />
                    {label}
                    {href === "/admin" && <ArrowUpRight size={15} className="ml-auto" />}
                  </Link>
                ))}
              </div>
            ),
        )}
      </nav>
      <Link href="/blog/write" className="ws-btn">
        <PenLine size={17} />
        Write an article
      </Link>
    </aside>
  );
}

"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { sections } from "./Sidebar";
import { LayoutDashboard } from "lucide-react";

const phoneSections = [
  ...sections.filter((s) => s.href !== "/notifications"),
  { href: "/dashboard", label: "Me", icon: LayoutDashboard },
];
export default function BottomTabBar() {
  const path = usePathname();
  return (
    <nav className="ws-bottom" aria-label="Campus navigation">
      {phoneSections.map(({ href, label, icon: Icon }) => (
        <Link
          href={href}
          key={href}
          aria-current={path === href || path.startsWith(href + "/") ? "page" : undefined}
        >
          <Icon size={21} />
          {label}
        </Link>
      ))}
    </nav>
  );
}

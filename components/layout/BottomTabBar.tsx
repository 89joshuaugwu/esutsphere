"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { sections } from "./Sidebar";
export default function BottomTabBar() {
  const path = usePathname();
  return (
    <nav className="ws-bottom" aria-label="Campus navigation">
      {sections.map(({ href, label, icon: Icon }) => (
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

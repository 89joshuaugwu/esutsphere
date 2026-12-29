"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Menu, X, ArrowUpRight } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { ThemeButton } from "@/hooks/useTheme";
import Logo from "@/components/ui/Logo";

const items = [["Home", "/"], ["Library", "/library"], ["Explore", "/explore"], ["Blog", "/blog"], ["About", "/about"]];
export default function LandingNav() {
  const pathname = usePathname();
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const header = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!open) return;
    function outside(event: Event) { if (!header.current?.contains(event.target as Node)) setOpen(false); }
    function key(e: KeyboardEvent) { if (e.key === "Escape") { setOpen(false); toggle.current?.focus(); } }
    document.addEventListener("keydown", key);
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    return () => {
      document.removeEventListener("keydown", key);
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
    };
  }, [open]);
  const links = items.map(([name, path]) =>
    <Link key={path} href={path} aria-current={pathname === path || pathname.startsWith(path + "/") ? "page" : undefined} onClick={() => setOpen(false)}>{name}</Link>);
  return <header className="public-head" ref={header}>
    <div className="wrap head-row">
      <Logo href="/" />
      <nav className="desktop-links" aria-label="Main">{links}</nav>
      <div className="head-actions">
        <ThemeButton />
        {!user && <Link href="/login" className="head-sign">Sign in</Link>}
        <Link className="action primary head-join" href={user ? "/feed" : "/signup"}>{user ? "My feed" : "Get started"}<ArrowUpRight size={17} /></Link>
        <button className="menu-key" aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open} aria-controls="compact-nav" ref={toggle} onClick={() => setOpen(!open)}>{open ? <X /> : <Menu />}</button>
      </div>
    </div>
    <nav id="compact-nav" aria-label="Mobile" hidden={!open}>{links}
      <Link href="/contact" onClick={() => setOpen(false)}>Contact</Link>
      <Link href={user ? "/dashboard" : "/login"} onClick={() => setOpen(false)}>{user ? "Dashboard" : "Sign in"}</Link>
    </nav>
  </header>;
}

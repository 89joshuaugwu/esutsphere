import Link from "next/link";
import Logo from "@/components/ui/Logo";
import { ArrowUpRight } from "lucide-react";
export default function Footer() {
  return <footer className="public-foot">
    <div className="wrap">
      <div className="foot-row">
        <Logo href="/" size="sm" />
        <nav aria-label="Footer">
          <Link href="/about">About</Link><Link href="/contact">Contact</Link>
          <Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link>
          <a href="https://acadegrade.vercel.app/" rel="noopener noreferrer" target="_blank">AcadeGrade <ArrowUpRight size={14}/></a>
        </nav>
      </div>
      <div className="foot-base"><span>© {new Date().getFullYear()} AcadeSphere</span><span>Independent student community · Enugu, Nigeria</span></div>
    </div>
  </footer>;
}

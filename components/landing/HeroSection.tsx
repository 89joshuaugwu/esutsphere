import Image from "next/image";
import Link from "next/link";
import { ArrowRight, BookOpen, GraduationCap, FileText, Check, MessagesSquare } from "lucide-react";

export function CampusArt() {
  return <div className="campus-art" aria-hidden="true">
    <div className="disc" />
    <svg className="doodles" viewBox="0 0 560 500" fill="none" strokeLinecap="round" strokeLinejoin="round">
      <ellipse cx="280" cy="263" rx="270" ry="146" transform="rotate(-31 280 263)" stroke="currentColor" strokeWidth="1.7" opacity=".55" strokeDasharray="5 8" />
      <path d="M112 101l-24-23m44 10-9-32m-32 65-32-9M464 350l19-11m-15 27 27-2m-30 16 22 10" stroke="#F8AE25" strokeWidth="6"/>
      <path d="M69 178q-1 21-20 24 18 1 20 21 2-20 21-21-19-3-21-24Z" fill="#FFBD35"/>
      <path d="M475 59q-1 15-16 18 14 1 16 16 2-15 16-16-14-3-16-18Z" fill="currentColor"/>
      <path d="M90 404c11 29 65 44 57 20-7-24-72 21 45 49" stroke="currentColor" strokeDasharray="6 7" strokeWidth="2.5"/>
    </svg>
    <div className="photo-mask">
      <picture>
        <source media="(max-width: 640px)" srcSet="/images/students-600.webp" />
        <Image src="/images/students-1100.webp" unoptimized loading="eager" fetchPriority="high" width="1100" height="1100" alt=""/>
      </picture>
      <Image className="laptop-mark" src="/brand/symbol-light.svg" unoptimized width="38" height="38" alt=""/>
    </div>
    <div className="float-file">
      <span><FileText size={21}/></span><div><strong>MTH 101</strong><small>Lecture notes</small></div><Check className="file-check" size={18} strokeWidth={3}/>
    </div>
    <div className="float-discussion"><MessagesSquare size={20}/><strong>Class discussion</strong></div>
    <svg className="paper-plane" viewBox="0 0 112 106" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round">
      <path d="M8 49 102 7 78 89 53 67 34 82 37 59Z" fill="#FFC443" />
      <path d="m34 82 9-20 59-55-65 52m6 3 10 5"/>
    </svg>
  </div>;
}
export default function HeroSection() {
  return <section className="wrap intro">
    <div className="intro-copy">
      <div className="campus-note"><GraduationCap size={19} strokeWidth={2.2}/> For the ESUT community</div>
      <h1>Your campus,<br/><em>connected.<svg viewBox="0 0 365 26" preserveAspectRatio="none" aria-hidden="true">
        <path d="M4 21C84 1 268 -1 361 14Q364 17 356 17C217 9 122 11 8 26Q0 26 4 21Z" fill="#FFBA2E" />
      </svg></em></h1>
      <p>Find lecture notes and past questions, share ideas and stay in the loop with your classmates.</p>
      <div className="hero-actions">
        <Link href="/signup" className="action primary">Join for free <ArrowRight size={19}/></Link>
        <Link href="/library" className="action outline-action"><BookOpen size={19}/> Browse library</Link>
      </div>
    </div>
    <CampusArt />
  </section>;
}

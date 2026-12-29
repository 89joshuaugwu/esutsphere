import Link from "next/link";
import Image from "next/image";
import { ArrowUpRight, ArrowRight, Plus } from "lucide-react";
import LandingNav from "@/components/landing/LandingNav";
import HeroSection from "@/components/landing/HeroSection";
import Footer from "@/components/landing/Footer";
import StudyShelf from "@/components/library/StudyShelf";

const destinations = [
  ["library", "Resource library", "Lecture notes, past questions and course materials.", "/library"],
  ["chat", "Campus feed", "Ask questions and catch up with your class.", "/feed"],
  ["explore", "Explore", "Discover popular resources and contributors.", "/explore"],
  ["blog", "Campus blog", "Read student stories, study tips and guides.", "/blog"],
];
const questions = [
  ["Who can join AcadeSphere?", "Students and lecturers at Enugu State University of Science and Technology (ESUT) can create a free account. Anyone can browse public resources."],
  ["How do I find past questions?", "Open the library and enter your course code. Choose Past Questions in the type filter, then narrow the results by level or department."],
  ["Why do I need to verify my account?", "A reviewer checks your admission letter or staff ID before you can contribute. You can browse public materials while you wait for approval."],
  ["Can I use my AcadeGrade login?", "AcadeSphere accounts are separate for now. Use Google or your email address to join. Your grades and academic record stay in AcadeGrade."],
];
export default function Home() {
  return <>
    <LandingNav />
    <main className="landing" id="main">
      <HeroSection />
      <section className="wrap destinations" aria-label="Explore AcadeSphere">
        {destinations.map(([art, name, copy, href]) =>
          <Link className={`destination tile-${art}`} key={art} href={href}>
            <Image src={`/images/${art}.webp`} alt="" width={88} height={88} unoptimized />
            <span className="tile-arrow"><ArrowUpRight size={19}/></span>
            <h2>{name}</h2><p>{copy}</p>
          </Link>)}
      </section>
      <div className="wrap"><StudyShelf /></div>
      <section className="wrap questions" id="faq">
        <div><h2>Before you join</h2><p>Still have a question?</p><Link href="/contact">Contact us <ArrowRight size={16}/></Link></div>
        <div>{questions.map(([question, answer]) => <details key={question} name="faq">
          <summary>{question}<Plus size={19}/></summary><p>{answer}</p>
        </details>)}</div>
      </section>
      <section className="wrap join-band"><div><h2>Bring your class along.</h2><p>Share a useful note or start a conversation.</p></div>
        <Link href="/signup" className="action">Create free account <ArrowRight size={18}/></Link>
      </section>
    </main>
    <Footer />
  </>;
}

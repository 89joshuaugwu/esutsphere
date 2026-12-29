import Link from "next/link";
import {ArrowRight,ArrowUpRight} from "lucide-react";
import Footer from "@/components/landing/Footer";
import {CampusArt} from "@/components/landing/HeroSection";
export default function AboutPage(){
  return <>
    <section className="wrap intro about-intro">
      <div className="intro-copy">
        <h1>About <em>AcadeSphere</em></h1>
        <p>When a classmate shares a useful handout in a group chat, it can disappear under a hundred messages. AcadeSphere gives that handout a home where the next student can find it by course code.</p>
        <Link className="action primary" href="/library">Visit the library <ArrowRight size={18}/></Link>
      </div>
      <CampusArt/>
    </section>
    <div className="wrap questions">
      <h2>Made for ESUT</h2>
      <div>
        <p>AcadeSphere is an independent community for students and lecturers at Enugu State University of Science and Technology. It is separate from the official university portal.</p>
        <p>Anyone can read public material. Members can share notes, ask questions and publish campus stories after an administrator reviews their application.</p>
        <p>Looking for your GPA or semester record? AcadeGrade is a separate service. Your academic records stay there.</p>
        <a href="https://acadegrade.vercel.app/" target="_blank" rel="noopener noreferrer">Open AcadeGrade <ArrowUpRight size={16}/></a>
      </div>
    </div><Footer/>
  </>;
}

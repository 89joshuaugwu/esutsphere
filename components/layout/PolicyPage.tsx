import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import Footer from "@/components/landing/Footer";

export default function PolicyPage({
  title,
  updated,
  sections,
}: {
  title: string;
  updated: string;
  sections: { heading: string; body: string; icon: LucideIcon }[];
}) {
  return (
    <>
      <article className="wrap policy-page">
        <header>
          <h1>{title}</h1>
          <p>Updated {updated}</p>
        </header>
        <div>
          <nav aria-label="On this page">
            {sections.map(({ heading }, i) => (
              <a key={heading} href={"#section-" + i}>
                {heading}
              </a>
            ))}
          </nav>
          <div>
            {sections.map(({ icon: Icon, heading, body }, i) => (
              <section id={"section-" + i} key={heading}>
                <h2>
                  <Icon size={21} />
                  {heading}
                </h2>
                <p>{body}</p>
              </section>
            ))}
            <Link className="ws-btn soft" href="/contact">
              Contact support
            </Link>
          </div>
        </div>
      </article>
      <Footer />
    </>
  );
}

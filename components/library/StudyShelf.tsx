"use client";
import { useRef, useState } from "react";
import { ArrowRight, ArrowUpRight, Bookmark, X, Download, Calculator, CodeXml, BookOpenText, Atom } from "lucide-react";
import Link from "next/link";
const guides = [
  {code:"MTH 101", name:"Solving quadratic equations", icon:Calculator, subject:"Mathematics",
   learn:"Write the equation as ax² + bx + c = 0. If a is 1, look for two numbers that multiply to c and add up to b. When the factors are hard to spot, use x = (−b ± √(b² − 4ac)) / (2a).",
   example:"For x² − 5x + 6 = 0, the pair is −2 and −3. So (x − 2)(x − 3) = 0. Either factor can be zero, which gives x = 2 or x = 3.",
   prompt:"Solve x² + x − 12 = 0. Check both results in the original equation.",
   answer:"The pair is 4 and −3. From (x + 4)(x − 3) = 0 we get x = −4 or 3. Both 16 − 4 − 12 and 9 + 3 − 12 equal zero."},
  {code:"CSC 101", name:"Converting binary to decimal", icon:CodeXml, subject:"Computing",
   learn:"A binary digit is either 0 or 1. Starting at the right, each place is worth twice as much as the previous one. Add the place values for the digits that are 1.",
   example:"In 10110₂ the five places are worth 16, 8, 4, 2 and 1. The digits that are on are worth 16 + 4 + 2. The decimal value is 22.",
   prompt:"Convert 11001₂ to decimal. What changes if you add a zero on the right?",
   answer:"16 + 8 + 1 = 25. Adding a zero on the right shifts every digit one place to the left, so 110010₂ is 50."},
  {code:"PHY 101", name:"Speed and displacement", icon:Atom, subject:"Physics",
   learn:"Distance counts every metre you travel. Displacement measures the change from your starting position to your final position, including direction. Divide each by elapsed time to get average speed and average velocity respectively.",
   example:"Walk 60 m east, then 20 m west in a total of 40 s. You cover 80 m and end 40 m east of the start. Your average speed is 2 m/s. Your average velocity is 1 m/s east.",
   prompt:"A runner completes one 400 m lap in 80 s. What are the average speed and the average velocity?",
   answer:"The runner travels 400 m in 80 s, so average speed is 5 m/s. Starting and finishing at the same point gives zero displacement, so average velocity is 0 m/s."},
  {code:"GST 101", name:"Writing a focused paragraph", icon:BookOpenText, subject:"Use of English",
   learn:"Make one claim in the opening sentence. Add one specific detail that supports it. Explain how the detail helps the reader understand the claim. Move any second, unrelated claim to a new paragraph.",
   example:"“A library study group can make revision more focused. Our group begins each meeting with one past question. That gives us a clear target before we open our notes.” The second sentence shows the routine and the last one connects it to the claim.",
   prompt:"Which detail supports a paragraph about reducing the cost of textbooks? A. The library opens early. B. Students can borrow core textbooks for a semester.",
   answer:"B directly explains how borrowing can replace a purchase. A is more useful in a paragraph about access before lectures."}
];

export default function StudyShelf({query = "", compact = false, alwaysShow = false}: {query?: string; compact?: boolean; alwaysShow?: boolean}) {
  const [active, setActive] = useState(guides[0]);
  const [saved, setSaved] = useState<string[]>([]);
  const [onlySaved, setOnlySaved] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const normal = (s: string) => s.trim().toLowerCase().replace(/\s/g, "");
  const matches = guides.filter(g => (!onlySaved || saved.includes(g.code)) && normal(g.code + g.name + g.subject).includes(normal(query)));
  function read() {
    try {
      const list: unknown = JSON.parse(localStorage.getItem("sphere-guides") || "[]");
      if (Array.isArray(list)) setSaved(list.filter(v => typeof v === "string"));
    } catch { /* Storage is optional */ }
  }
  function toggle() {
    const next = saved.includes(active.code) ? saved.filter(id => id !== active.code) : [...saved, active.code];
    setSaved(next);
    try { localStorage.setItem("sphere-guides",JSON.stringify(next)); } catch { /* Keep the session list */ }
  }
  if (!alwaysShow && compact && !onlySaved && !matches.length) return null;
  return <section className={compact ? "shelf compact" : "shelf"} aria-label="Revision guides">
    <div className="shelf-heading">
      <h2>Quick revision</h2>
      <button type="button" aria-pressed={onlySaved} onClick={() => { read(); setOnlySaved(!onlySaved); }}>
        <Bookmark size={16} fill={onlySaved ? "currentColor" : "none"}/>{onlySaved ? "Show all" : "Saved guides"}
      </button>
    </div>
    <div className="guide-grid">
      {matches.map(g => <button className="guide" key={g.code} onClick={() => { read(); setActive(g); dialog.current?.showModal(); }}>
        <span className="guide-icon"><g.icon size={24}/></span>
        <span><small>{g.code}</small><strong>{g.name}</strong></span><ArrowUpRight size={18}/>
      </button>)}
    </div>
    {!matches.length && <p role="status">{onlySaved ? "No saved guides here yet. Open a guide and tap Save to keep it on this device." : "No matching guide. Try another subject or course code."}</p>}
    {!compact && <Link className="text-action" href="/library">Browse all resources <ArrowRight size={17}/></Link>}
    <dialog className="study-dialog" ref={dialog} aria-labelledby="guide-name" onClick={e => { if (e.target === dialog.current) dialog.current.close(); }}>
      <article key={active.code}>
        <div className="dialog-top"><strong>{active.code} · Revision guide</strong><button aria-label="Close guide" onClick={() => dialog.current?.close()}><X size={20}/></button></div>
        <h2 id="guide-name">{active.name}</h2>
        <p>{active.learn}</p>
        <h3>Worked example</h3><p>{active.example}</p>
        <h3>Try it yourself</h3><p>{active.prompt}</p>
        <details><summary>Check your answer</summary><p>{active.answer}</p></details>
        <div className="guide-tools">
          <button type="button" onClick={toggle} aria-pressed={saved.includes(active.code)}><Bookmark size={17} fill={saved.includes(active.code) ? "currentColor" : "none"}/>{saved.includes(active.code) ? "Saved" : "Save"}</button>
          <a href={"data:text/plain;charset=utf-8," + encodeURIComponent([active.code+" — "+active.name, active.learn, "Worked example", active.example, "Try it yourself", active.prompt, "Answer", active.answer,"AcadeSphere · Independent study guide"].join("\n\n"))} download={active.code+"-revision.txt"}><Download size={17}/> Download</a>
        </div>
        <small>AcadeSphere study guide · Independent of official course materials</small>
      </article>
    </dialog>
  </section>;
}

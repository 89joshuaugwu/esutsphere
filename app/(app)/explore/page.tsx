"use client";
import {useState, useEffect} from "react";
import Link from "next/link";
import {collection, query, getDocs, where, limit, orderBy} from "firebase/firestore";
import {ArrowUpRight, Search} from "lucide-react";
import {db, firebaseReady} from "@/lib/firebase";
import type {Document,User} from "@/types";
import {useAuth} from "@/hooks/useAuth";
import {isContentVisible} from "@/lib/privacy";
import PageHeading from "@/components/layout/PageHeading";
import StudyShelf from "@/components/library/StudyShelf";
import DocumentCard from "@/components/library/DocumentCard";

type Contributor = Pick<User,"username"|"displayName"|"points"|"department">;
const tabs = ["Popular materials","Top contributors","Revision guides"];
export default function ExplorePage() {
  const {user}=useAuth();
  const [term,search]=useState("");
  const [tab,select]=useState(firebaseReady ? 0 : 2);
  const [people,setPeople]=useState<Contributor[]>([]);
  const [docs,setDocs]=useState<Document[]>([]);
  const [loading,setLoading]=useState(firebaseReady);
  const [error,setError]=useState(!firebaseReady);
  useEffect(()=>{
    if (!firebaseReady || tab===2) return;
    let active=true;
    async function load() {
      try {
        if (tab===1) {
          const res = await fetch("/api/contributors");
          if (!res.ok) throw new Error();
          const data = await res.json();
          if (active) setPeople(data);
        } else {
          const ref=collection(db,"documents");
          const snap=await getDocs(user ? query(ref,orderBy("downloadCount","desc"),limit(50)) : query(ref,where("privacy","==","public")));
          if (active) setDocs(snap.docs.map(d=>({...d.data(),id:d.id}) as Document)
            .filter(d=>d.isApproved!==false && isContentVisible(d,user)).sort((a,b)=>(b.downloadCount||0)-(a.downloadCount||0)).slice(0,12));
        }
        if (active) setError(false);
      } catch { if(active) setError(true); }
      finally { if(active) setLoading(false); }
    }
    void load();
    return ()=>{ active=false; };
  },[tab,user]);
  const matches=(values:string[])=>values.join(" ").toLowerCase().replace(/\s/g,"").includes(term.toLowerCase().replace(/\s/g,""));
  const profiles=people.filter(u=>matches([u.displayName,u.username,u.department]));
  const materials=docs.filter(d=>matches([d.title,d.courseCode,d.department]));
  return <div className="browse">
    <PageHeading art="explore" title="Explore" description="Find useful resources and the people who share them."/>
    <div className="switch-row">{tabs.map((title,i)=><button key={i} aria-pressed={tab===i} onClick={()=>{if (i!==tab) {setLoading(firebaseReady);select(i);search("");}}}>{title}</button>)}</div>
    <div className="search-field"><Search size={18}/><input aria-label="Search this section" type="search" placeholder={"Search "+tabs[tab].toLowerCase()} value={term} onChange={e=>search(e.target.value)}/></div>
    {tab===2 ? <StudyShelf query={term} compact alwaysShow/> : loading ? <p className="empty-state" role="status">Loading…</p> : error || !(tab ? profiles : materials).length ?
      <div className="empty-state" role="status"><p>{error ? "We couldn’t load this list right now." : term ? "No results. Try another search." : "No results yet."}</p>
        <button className="text-action" onClick={()=>{select(2);search("");}}>Open revision guides <ArrowUpRight size={17}/></button>
      </div> : tab===1 ? <div className="guide-grid">{profiles.map(person=>
        <Link className="guide" key={person.username} href={`/profile/${person.username}`}>
          <span className="guide-icon">{person.displayName.slice(0,1)}</span><span><strong>{person.displayName}</strong><small>{person.department} · {person.points} pts</small></span><ArrowUpRight size={18}/>
        </Link>)}</div> : <div className="material-grid">{materials.map(d=><DocumentCard key={d.id} doc={d}/>)}</div>}
  </div>;
}

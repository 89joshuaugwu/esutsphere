"use client";
import {useState, useEffect} from "react";
import Link from "next/link";
import {collection, query, orderBy, where, onSnapshot} from "firebase/firestore";
import {Search, SlidersHorizontal, Upload, X} from "lucide-react";
import PageHeading from "@/components/layout/PageHeading";
import DocumentCard from "@/components/library/DocumentCard";
import UploadModal from "@/components/library/UploadModal";
import StudyShelf from "@/components/library/StudyShelf";
import {CONTENT_TYPES, LEVELS, DEPARTMENTS} from "@/constants/departments";
import {useAuth} from "@/hooks/useAuth";
import {db, firebaseReady} from "@/lib/firebase";
import {isContentVisible} from "@/lib/privacy";
import type {Document} from "@/types";

const defaults = {type:"",level:"",dept:"",lecturer:false,sort:"recent"};
const clean = (s:string) => (s || "").toLowerCase().replace(/\s/g,"");
export default function LibraryPage() {
  const {user} = useAuth();
  const [upload, setUpload] = useState(false);
  const [input,setInput] = useState("");
  const [open,setOpen] = useState(false);
  const [filters,set] = useState(defaults);
  const [documents,update] = useState<Document[]>([]);
  const [loading,wait] = useState(firebaseReady);
  const [failed,fail] = useState(!firebaseReady);
  const [retry,refresh] = useState(0);
  const loggedIn = !!user;
  useEffect(()=>{
    if (!firebaseReady) return;
    const docs = collection(db,"documents");
    const list = loggedIn ? query(docs,orderBy("createdAt","desc")) : query(docs,where("privacy","==","public"));
    return onSnapshot(list, snap=>{
      update(snap.docs.map(d=>({...d.data(),id:d.id}) as Document));
      wait(false);
      fail(false);
    },()=>{wait(false);fail(true);});
  },[loggedIn,retry]);
  const {type,level,dept,lecturer,sort} = filters;
  const count = [type,level,dept,lecturer].filter(Boolean).length;
  const term = clean(input);
  const visible = documents.filter(d=>d.isApproved !== false && isContentVisible(d,user)
      && (!term || [d.courseCode,d.title,d.courseName].some(field=>clean(field).includes(term)))
      && (!type || type===d.contentType) && (!level || d.level?.replace(/L$/,"")===level)
      && (!dept || dept===d.department) && (!lecturer || d.isLecturerUpload))
    .sort((a,b)=>sort==="downloads" ? (b.downloadCount||0)-(a.downloadCount||0) : sort==="likes" ? (b.likesCount||0)-(a.likesCount||0) : (b.createdAt?.seconds||0)-(a.createdAt?.seconds||0));
  return <div className="browse">
    <PageHeading art="library" title="Resource library" description="Look up a course, find past questions or share your own notes.">
      {user ? <button className="action primary" onClick={()=>setUpload(true)} disabled={user.approvalStatus!=="approved"}><Upload size={17}/>{user.approvalStatus==="approved" ? "Upload material" : "Approval pending"}</button> :
        <Link className="action primary" href="/signup"><Upload size={17}/>Join to upload</Link>}
    </PageHeading>
    <div className="library-tools">
      <div className="search-field"><Search size={20}/>
        <input type="search" aria-label="Search library" placeholder="Search by course code or title" value={input} onChange={e=>setInput(e.target.value)}/>
      </div>
      <button className="filter-toggle" aria-expanded={open} aria-controls="library-filters" onClick={()=>setOpen(!open)}>
        <SlidersHorizontal size={17}/>Filters {count>0 && "("+count+")"}
      </button>
      <select aria-label="Sort materials" value={sort} onChange={e=>set({...filters,sort:e.target.value})}>
        <option value="recent">Latest first</option><option value="downloads">Most downloaded</option><option value="likes">Most liked</option>
      </select>
    </div>
    <div id="library-filters" hidden={!open}>
      <label>Type<select value={type} onChange={e=>set({...filters,type:e.target.value})}><option value="">All materials</option>
        {CONTENT_TYPES.map(t=><option key={t.value} value={t.value}>{t.label}</option>)}</select></label>
      <label>Level<select value={level} onChange={e=>set({...filters,level:e.target.value})}><option value="">All levels</option>
        {LEVELS.map(l=><option key={l} value={l}>{l==="PG"?"Postgraduate":l+"L"}</option>)}</select></label>
      <label>Department<select value={dept} onChange={e=>set({...filters,dept:e.target.value})}><option value="">All departments</option>
        {DEPARTMENTS.map(d=><option key={d.name}>{d.name}</option>)}</select></label>
      <label><input type="checkbox" checked={lecturer} onChange={e=>set({...filters,lecturer:e.target.checked})}/> Lecturers only</label>
    </div>
    {(count>0 || input || sort!=="recent") && <button className="text-action reset-filters" onClick={()=>{setInput("");set(defaults);}}><X size={16}/>Clear search and filters</button>}
    {!count && <StudyShelf compact query={input}/>}
    <h2 className="group-title">Shared materials</h2>
    {loading ? <p role="status">Loading shared materials…</p> : failed ? <div className="empty-state">
      <p>Shared materials are unavailable right now.</p>{firebaseReady && <button className="text-action" onClick={()=>{wait(true);refresh(retry+1);}}>Try again</button>}
    </div> : visible.length ? <div className="material-grid">{visible.map(d=><DocumentCard key={d.id} doc={d}/>)}</div> :
      <p className="empty-state" role="status">{term || count ? "No shared materials match your search. Try a different course or clear the filters." : "No materials have been shared yet."}</p>}
    {upload && <UploadModal isOpen onClose={()=>setUpload(false)}/>}
  </div>;
}

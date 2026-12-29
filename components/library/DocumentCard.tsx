import Link from "next/link";
import { Download, Heart, Eye, FileText } from "lucide-react";
import type { Document } from "@/types";
import { CONTENT_TYPES } from "@/constants/departments";

export default function DocumentCard({doc}:{doc:Document}) {
  const type = CONTENT_TYPES.find(t=>t.value === doc.contentType);
  return <Link className="material" href={`/library/${doc.id}`}>
    <div><FileText size={19}/>{doc.courseCode || "General"}<small>{type?.label || "Document"}</small></div>
    <h3>{doc.title}</h3>
    <p>{doc.description}</p>
    <div className="material-stats">
      <span>{doc.isLecturerUpload ? "Lecturer · " : ""}@{doc.uploaderUsername}</span>
      <Eye aria-label="Views" size={14}/>{(doc.viewCount || 0).toLocaleString()}
      <Download aria-label="Downloads" size={14}/>{(doc.downloadCount || 0).toLocaleString()}
      <Heart aria-label="Likes" size={14}/>{(doc.likesCount || 0).toLocaleString()}
    </div>
  </Link>;
}

"use client";

import { useState, use, useEffect, useRef } from "react";
import { Document, Page, pdfjs } from "react-pdf";
import { ZoomIn, ZoomOut, Download, ArrowLeft, RotateCcw, Loader2 } from "lucide-react";
import Link from "next/link";
import { Empty } from "@/components/ui/Workspace";
import { doc, getDoc } from "firebase/firestore";
import { db, firebaseReady } from "@/lib/firebase";
import type { Document as LibraryDocument } from "@/types";
import { useAuth } from "@/hooks/useAuth";

/**
 * Note: CSS imports for AnnotationLayer and TextLayer removed
 * because they are not used and caused Vercel build errors.
 */

// Worker configuration using a reliable CDN
pdfjs.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;

export default function DocumentPreviewPage({ params }: { params: Promise<{ docId: string }> }) {
  const [current, setCurrent] = useState(1);
  const [width, setWidth] = useState(320);
  const viewer = useRef<HTMLDivElement>(null);
  const unwrappedParams = use(params);
  const [numPages, setNumPages] = useState<number>();
  const [scale, setScale] = useState(1.0);
  const [document, setDocument] = useState<LibraryDocument | null>(null);
  const [loading, setLoading] = useState(firebaseReady);
  const [permissionDenied, setPermissionDenied] = useState(false);
  const { user } = useAuth();

  const memberId = user?.uid,
    role = user?.role,
    department = user?.department,
    currentLevel = user?.currentLevel;
  useEffect(() => {
    if (!firebaseReady) return;
    async function loadDoc() {
      try {
        const { updateDoc, increment } = await import("firebase/firestore");
        const docRef = doc(db, "documents", unwrappedParams.docId);
        const snap = await getDoc(docRef);

        if (snap.exists()) {
          const docData = { id: snap.id, ...snap.data() } as LibraryDocument;
          const { isContentVisible } = await import("@/lib/privacy");
          if (
            docData.isApproved === false ||
            !isContentVisible(docData, memberId ? { uid: memberId, role, department, currentLevel } : null) ||
            !/^https:\/\//i.test(docData.fileUrl)
          ) {
            setPermissionDenied(true);
            setLoading(false);
            return;
          }
          setDocument(docData);

          try {
            await updateDoc(docRef, { viewCount: increment(1) });
          } catch {
            // ignore if permission denied
          }
        }
      } catch (err) {
        console.error("Failed to fetch doc:", err);
      } finally {
        setLoading(false);
      }
    }
    loadDoc();
  }, [unwrappedParams.docId, memberId, role, department, currentLevel]);

  useEffect(() => {
    const node = viewer.current;
    if (!node) return;
    const resize = new ResizeObserver(([entry]) =>
      setWidth(Math.min(830, Math.max(160, entry.contentRect.width - 24))),
    );
    resize.observe(node);
    return () => resize.disconnect();
  }, [document, loading]);

  function onDocumentLoadSuccess({ numPages }: { numPages: number }): void {
    setNumPages(numPages);
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-brand" />
      </div>
    );
  }

  if (permissionDenied || !document)
    return (
      <div className="py-8">
        <Empty
          icon={Download}
          title="Resource unavailable"
          hint="This file may be restricted to another class or no longer available."
        >
          <Link href="/library" className="ws-btn soft">
            Browse library
          </Link>
        </Empty>
      </div>
    );
  const file = document.fileUrl;
  const pdf = document.fileType === "pdf" || /\\.pdf($|[?#])/i.test(file);
  const pictures = (
    document.isMultiImage
      ? document.fileUrls || []
      : document.fileType === "image" || /\\.(jpe?g|gif|png|webp)($|[?#])/i.test(file)
        ? [file]
        : []
  ).filter((url) => url.startsWith("https://"));
  const office = ["docx", "pptx"].includes(document.fileType) || /\\.(docx?|pptx?)($|[?#])/i.test(file);
  const total = pdf ? numPages || 1 : Math.max(1, pictures.length);
  const source = pictures[current - 1] || file;
  function turn(n: number) {
    setCurrent(n);
    viewer.current?.scrollTo(0, 0);
  }
  return (
    <div className="library-view">
      <Link href="/library" className="text-action text-sm">
        <ArrowLeft size={16} />
        Library
      </Link>
      <div className="section-head">
        <div>
          <h1>{document.title}</h1>
          <p>
            {[
              document.courseCode,
              document.contentType?.replaceAll("_", " "),
              document.uploaderUsername ? "@" + document.uploaderUsername : document.uploaderName,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
        <a
          className="ws-btn"
          href={source}
          rel="noreferrer"
          target="_blank"
          download
          onClick={async () => {
            const { updateDoc, increment } = await import("firebase/firestore");
            await updateDoc(doc(db, "documents", document.id), { downloadCount: increment(1) }).catch(
              () => {},
            );
          }}
        >
          <Download size={17} />
          {pictures.length > 1 ? "Download page" : "Download"}
        </a>
      </div>
      {document.description && <p className="mb-5 text-text-muted">{document.description}</p>}
      <div className="ws-box overflow-hidden">
        {(pdf || !!pictures.length) && (
          <div className="reader-tools">
            <div>
              <button disabled={current <= 1} onClick={() => turn(current - 1)}>
                Previous
              </button>
              <span aria-live="polite">
                {current} / {total}
              </span>
              <button disabled={current >= total} onClick={() => turn(current + 1)}>
                Next
              </button>
            </div>
            <div>
              <button
                aria-label="Zoom out"
                disabled={scale <= 0.55}
                onClick={() => setScale((s) => Math.max(0.55, s - 0.15))}
              >
                <ZoomOut size={18} />
              </button>
              <span>{Math.round(scale * 100)}%</span>
              <button
                aria-label="Zoom in"
                disabled={scale >= 2.5}
                onClick={() => setScale((s) => Math.min(2.5, s + 0.15))}
              >
                <ZoomIn size={18} />
              </button>
              <button aria-label="Reset zoom" onClick={() => setScale(1)}>
                <RotateCcw size={17} />
              </button>
            </div>
          </div>
        )}
        <div className="reader-scroll" ref={viewer} tabIndex={0} role="region" aria-label="Document pages">
          {pdf ? (
            <Document
              file={file}
              onLoadSuccess={onDocumentLoadSuccess}
              loading="Opening PDF…"
              error="Preview unavailable. Use Download to open the file."
            >
              <Page
                pageNumber={current}
                width={width}
                scale={scale}
                renderTextLayer={false}
                renderAnnotationLayer={false}
              />
            </Document>
          ) : pictures.length ? (
            <img src={source} alt={document.title + " · page " + current} style={{ width: width * scale }} />
          ) : document.fileType === "audio" ? (
            <audio controls src={file} />
          ) : office && document.privacy === "public" ? (
            <iframe
              title={document.title}
              src={`https://docs.google.com/gview?url=${encodeURIComponent(file)}&embedded=true`}
            />
          ) : (
            <p className="p-12 text-center">Download this file to open it on your device.</p>
          )}
        </div>
      </div>
    </div>
  );
}

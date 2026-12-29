"use client";

import { useState, use, useEffect } from "react";
import { Document, Page, pdfjs } from "react-pdf";
import { ZoomIn, ZoomOut, Download, ArrowLeft, RotateCcw, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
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
  const router = useRouter();
  const unwrappedParams = use(params);
  const [numPages, setNumPages] = useState<number>();
  const [scale, setScale] = useState(1.0);
  const [document, setDocument] = useState<LibraryDocument | null>(null);
  const [loading, setLoading] = useState(firebaseReady);
  const [permissionDenied, setPermissionDenied] = useState(false);
  const { user } = useAuth();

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
          if (docData.isApproved === false || !isContentVisible(docData, user) || !/^https:\/\//i.test(docData.fileUrl)) {
            setPermissionDenied(true);
            setLoading(false);
            return;
          }
          setDocument(docData);
          
          try {
            await updateDoc(docRef, { viewCount: increment(1) });
          } catch (e) {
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
  }, [unwrappedParams.docId]);

  function onDocumentLoadSuccess({ numPages }: { numPages: number }): void {
    setNumPages(numPages);
  }

  if (loading) {
    return <div className="flex items-center justify-center py-20"><Loader2 className="w-8 h-8 animate-spin text-brand" /></div>;
  }

  if (permissionDenied || !document) {
    return <div className="text-center py-20 text-text-muted">Document not found or you don&apos;t have permission to view it.</div>;
  }

  return (
    <div className="space-y-4 md:space-y-6 pb-20 md:pb-8">
      {/* Navigation */}
      <button 
        onClick={() => router.back()} 
        className="text-text-muted hover:text-text-primary flex items-center gap-2 text-sm transition-colors"
      >
        <ArrowLeft className="w-4 h-4" /> Back to Library
      </button>

      {/* Header Section */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="font-display text-[20px] md:text-3xl text-text-primary mb-1 break-words">
            {document.title}
          </h1>
          <p className="text-text-muted text-[12px] md:text-sm">
            Uploaded by @{document.uploaderUsername || "anonymous"} • {document.contentType} • {document.courseCode || "No Course"}
          </p>
        </div>
        <a href={document.fileUrl} download className="h-9 md:h-10 px-4 bg-brand/10 text-brand-light font-medium rounded-lg hover:bg-brand/20 flex items-center gap-2 transition-all shrink-0 text-sm w-full sm:w-auto justify-center">
          <Download className="w-4 h-4" /> Download
        </a>
      </div>

      {/* PDF Viewer Container — FULLY CONTAINED, zoom does NOT push page */}
      <div
        className="bg-[#0F0F1A] border border-white/10 rounded-[12px] md:rounded-[14px] relative shadow-[0_8px_40px_rgba(0,0,0,0.4)] md:shadow-[0_24px_80px_rgba(0,0,0,0.5)]"
        style={{ overflow: "hidden" }}
      >
        
        {/* Toolbar — sticky at top of viewer */}
        <div className="bg-[#0f0f1a]/95 backdrop-blur-[8px] border-b border-white/5 p-2 md:p-3 flex items-center justify-between sticky top-0 z-10">
          <span className="font-medium text-[11px] md:text-[13px] text-text-muted">
            {numPages ? `${numPages} Pages` : 'Loading...'}
          </span>
          <div className="flex items-center gap-1 md:gap-2">
            <button 
              onClick={() => setScale(s => Math.max(0.4, s - 0.15))} 
              className="w-7 h-7 md:w-8 md:h-8 rounded-md bg-white/5 hover:bg-white/10 flex items-center justify-center text-text-muted hover:text-white transition-colors"
            >
              <ZoomOut className="w-3.5 h-3.5 md:w-4 md:h-4" />
            </button>
            <span className="text-[11px] md:text-xs font-medium text-text-secondary w-10 md:w-12 text-center">
              {Math.round(scale * 100)}%
            </span>
            <button 
              onClick={() => setScale(s => Math.min(2.5, s + 0.15))} 
              className="w-7 h-7 md:w-8 md:h-8 rounded-md bg-white/5 hover:bg-white/10 flex items-center justify-center text-text-muted hover:text-white transition-colors"
            >
              <ZoomIn className="w-3.5 h-3.5 md:w-4 md:h-4" />
            </button>
            {scale !== 1.0 && (
              <button 
                onClick={() => setScale(1.0)} 
                className="w-7 h-7 md:w-8 md:h-8 rounded-md bg-white/5 hover:bg-white/10 flex items-center justify-center text-text-muted hover:text-white transition-colors"
                title="Reset zoom"
              >
                <RotateCcw className="w-3 h-3 md:w-3.5 md:h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* 
          Scrollable Canvas Area
          KEY FIX: overflow-auto on BOTH axes means zoom only scrolls
          inside this container and NEVER pushes the outer page width.
        */}
        <div
          className="overflow-auto bg-bg-base/50"
          style={{ maxHeight: "calc(70vh)", WebkitOverflowScrolling: "touch" }}
        >
          <div className="p-3 md:p-5 flex flex-col items-center gap-3 md:gap-4 min-w-fit">
            {document.fileUrl.endsWith('.pdf') || document.fileUrl.includes('pdf') ? (
              <Document 
                file={document.fileUrl} 
                onLoadSuccess={onDocumentLoadSuccess}
                loading={
                  <div className="flex flex-col items-center justify-center h-64 text-text-muted gap-3">
                    <span className="w-8 h-8 border-4 border-brand border-t-transparent rounded-full animate-spin" />
                    <p className="text-sm">Loading PDF document...</p>
                  </div>
                }
                error={<div className="p-8 md:p-12 text-center text-text-muted text-sm">Failed to load PDF document. You can still download it above.</div>}
              >
                {Array.from(new Array(numPages || 0), (_, index) => (
                  <div 
                    key={`page_${index + 1}`} 
                    className="mb-3 md:mb-6 shadow-[0_4px_20px_rgba(0,0,0,0.5)] rounded bg-white overflow-hidden"
                  >
                    <Page 
                      pageNumber={index + 1} 
                      scale={scale} 
                      renderTextLayer={false}
                      renderAnnotationLayer={false}
                      loading={
                        <div 
                          style={{ width: Math.min(600, 320) * scale, height: Math.min(800, 450) * scale }} 
                          className="bg-white/5 animate-pulse" 
                        />
                      }
                    />
                  </div>
                ))}
              </Document>
            ) : (
              <div className="flex flex-col items-center justify-center p-4 md:p-8 text-center w-full">
                {document.isMultiImage && document.fileUrls?.length ? (
                  <div className="flex flex-col gap-4 items-center w-full">
                    {document.fileUrls.map((url, i) => (
                      <div key={i} className="relative group w-full max-w-4xl">
                        <img src={url} alt={`${document.title} - Page ${i + 1}`} className="w-full rounded-lg shadow-lg" />
                        <a href={url} download={`${document.title.replace(/\s+/g, '_')}_Page_${i+1}`} className="absolute top-4 right-4 bg-black/60 hover:bg-black text-white p-2 rounded-full opacity-0 group-hover:opacity-100 transition-opacity" title="Download Image">
                          <Download className="w-4 h-4" />
                        </a>
                      </div>
                    ))}
                  </div>
                ) : document.fileUrl.match(/\.(jpeg|jpg|gif|png)$/i) || document.fileUrl.includes('image') ? (
                  <img src={document.fileUrl} alt={document.title} className="max-w-full rounded-lg shadow-lg" />
                ) : document.fileUrl.match(/\.(docx?|pptx?)$/i) ? (
                  <div className="w-full aspect-[4/3] max-w-4xl bg-white rounded-lg overflow-hidden shadow-lg">
                    <iframe 
                      src={`https://docs.google.com/gview?url=${encodeURIComponent(document.fileUrl)}&embedded=true`} 
                      className="w-full h-full border-0"
                      title={document.title}
                    />
                  </div>
                ) : (
                  <div className="text-text-muted space-y-4 py-16">
                    <p>This file type cannot be previewed directly in the browser.</p>
                    <a href={document.fileUrl} download className="inline-block px-6 py-2.5 bg-brand text-white font-semibold rounded-lg hover:bg-brand-light transition-colors">
                      Download File
                    </a>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

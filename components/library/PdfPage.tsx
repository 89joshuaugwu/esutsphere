"use client";
import { Document, Page, pdfjs } from "react-pdf";

// Load the same version of PDF.js and its worker, without an external CDN.
pdfjs.GlobalWorkerOptions.workerSrc = new URL(
  "pdfjs-dist/build/pdf.worker.min.mjs",
  import.meta.url,
).toString();

type Props = {
  file: string;
  current: number;
  width: number;
  scale: number;
  onLoad: (result: { numPages: number }) => void;
};
export default function PdfPage({ file, current, width, scale, onLoad }: Props) {
  return (
    <Document
      file={file}
      onLoadSuccess={onLoad}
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
  );
}

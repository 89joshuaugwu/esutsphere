import "server-only";
import { HttpError } from "./access";

const maxBytes = 4 * 1024 * 1024;
export async function readUpload(req:Request, kinds: "image" | "identity" | "material") {
  if (Number(req.headers.get("content-length")) > maxBytes + 65536) throw new HttpError(413,"Files must be under 4 MB.");
  const form = await req.formData().catch(()=>null);
  const file = form?.get("file");
  if (!(file instanceof File) || !file.size) throw new HttpError(400,"Choose a file.");
  if (file.size > maxBytes) throw new HttpError(413,"Files must be under 4 MB.");
  const bytes = Buffer.from(await file.arrayBuffer());
  const head = bytes.subarray(0,12);
  let ext = "";
  if (file.type === "image/png" && head.toString("hex").startsWith("89504e470d0a1a0a")) ext="png";
  if (file.type === "image/jpeg" && head.toString("hex").startsWith("ffd8ff")) ext="jpg";
  if (file.type === "image/webp" && head.toString("ascii",0,4)==="RIFF" && head.toString("ascii",8,12)==="WEBP") ext="webp";
  if (kinds !== "image" && file.type === "application/pdf" && head.toString("ascii",0,5)==="%PDF-") ext="pdf";
  if (kinds === "material" && head.toString("hex").startsWith("504b0304")) {
    if (file.type === "application/vnd.openxmlformats-officedocument.wordprocessingml.document") ext="docx";
    if (file.type === "application/vnd.openxmlformats-officedocument.presentationml.presentation") ext="pptx";
  }
  if (!ext) throw new HttpError(415,"Unsupported file format.");
  return {file,bytes,ext};
}

import "server-only";
import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import { createHash } from "node:crypto";

export function adminApp() {
  const existing = getApps()[0];
  if (existing) return existing;
  const credentials = process.env.FIREBASE_SERVICE_ACCOUNT_KEY;
  if (!credentials) throw new HttpError(503, "Account services are temporarily unavailable.");
  return initializeApp({ credential: cert(JSON.parse(credentials)) });
}

export class HttpError extends Error {
  constructor(public status: number, message: string) { super(message); }
}
export function failure(err: unknown) {
  if (err instanceof HttpError) return Response.json({error:err.message}, {status:err.status});
  console.error("AcadeSphere request failed", err instanceof Error ? err.name : "Unknown error");
  return Response.json({error:"Could not complete the request. Please try again later."}, {status:500});
}
export const validId = (id:unknown): id is string => typeof id === "string" && /^[a-zA-Z0-9_-]{1,128}$/.test(id);
export const validEmail = (email:unknown): email is string => typeof email === "string" && email.length <= 254 && /^[^\s<>@,;:"]+@[^\s<>@,;:"]+\.[^\s<>@,;:"]+$/.test(email);
export function escapeText(value:string) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");
}
export async function jsonBody(req: Request, max = 12000) {
  if (!req.headers.get("content-type")?.toLowerCase().startsWith("application/json")) throw new HttpError(415,"Expected JSON.");
  if (Number(req.headers.get("content-length")) > max) throw new HttpError(413,"Request too large.");
  const raw = await req.text();
  if (raw.length > max) throw new HttpError(413,"Request too large.");
  try {
    const json = JSON.parse(raw);
    if (!json || typeof json !== "object" || Array.isArray(json)) throw new Error();
    return json as Record<string, unknown>;
  } catch { throw new HttpError(400,"Invalid request."); }
}

export async function account(req: Request, requireApproval = true) {
  const token = /^Bearer ([^\s]+)$/i.exec(req.headers.get("authorization") || "")?.[1];
  if (!token) throw new HttpError(401,"Sign in to continue.");
  const app = adminApp();
  const decoded = await getAuth(app).verifyIdToken(token, true).catch(() => null);
  if (!decoded || !validId(decoded.uid)) throw new HttpError(401,"Sign in again.");
  const db = getFirestore(app);
  const user = (await db.collection("users").doc(decoded.uid).get()).data();
  if (user?.suspendedBy || (requireApproval && user?.approvalStatus !== "approved"))
    throw new HttpError(403,"An approved account is required.");
  return { uid:decoded.uid, email:decoded.email, user:user || {}, db, app };
}
export function canReview(reviewer: FirebaseFirestore.DocumentData, target: FirebaseFirestore.DocumentData) {
  return reviewer.role === "super_admin" || (reviewer.role === "class_admin" && !target.staffId && reviewer.classAdminDept && reviewer.classAdminLevel &&
    reviewer.classAdminDept === target.department && reviewer.classAdminLevel === target.currentLevel);
}
export function clientKey(req: Request) {
  return req.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "local";
}
export const keyFor = (value:string) => createHash("sha256").update(value).digest("hex");

// A single fixed-window document per scope works across serverless instances.
export async function limitAction(scope: string, count: number, windowMs = 60000) {
  const db = getFirestore(adminApp());
  const ref = db.collection("_requestLimits").doc(keyFor(scope));
  await db.runTransaction(async transaction => {
    const data = (await transaction.get(ref)).data();
    const now = Date.now();
    const active = data && data.until > now;
    if (active && data.count >= count) throw new HttpError(429,"Please wait before trying again.");
    const until = active ? data.until : now + windowMs;
    transaction.set(ref, { count: active ? data.count+1 : 1, until, deleteAt: new Date(until) });
  });
}

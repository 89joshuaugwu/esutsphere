import { auth } from "./firebase";

/** Attach a fresh ID token only to our own protected routes. */
export async function accountFetch(path: "/api/profile" | "/api/send-otp" | "/api/verify-otp" | "/api/send-email" | "/api/upload" | "/api/notifications/send" | "/api/verification" | `/api/verification?${string}`, options: RequestInit = {}) {
  const user = auth.currentUser;
  if (!user) throw new Error("Please sign in again.");
  const headers = new Headers(options.headers);
  headers.set("Authorization", "Bearer " + await user.getIdToken());
  return fetch(path, { ...options, headers, redirect: "error", cache: "no-store" });
}

export type MemberSuggestion = {id:string; username:string; displayName:string; department?:string; profilePicture:string};
export async function suggestMembers(prefix:string):Promise<MemberSuggestion[]> {
  if (!/^[a-z0-9_]{0,20}$/.test(prefix)) return [];
  const result = await accountFetch("/api/profile", {method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({prefix})});
  return result.ok ? result.json() : [];
}

"use client";
import { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import { auth, db, firebaseReady } from "@/lib/firebase";
import { useAuth } from "@/hooks/useAuth";
import { signOut } from "firebase/auth";
import { doc, onSnapshot } from "firebase/firestore";

const privateRoutes = ["/admin", "/class-admin", "/feed", "/dashboard", "/blog/write", "/notifications", "/search", "/onboarding"];

export default function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const path = usePathname();
  const { user, firebaseUser, loading } = useAuth();
  const [logoutAll, setLogoutAll] = useState(false);
  const isPrivate = privateRoutes.some(prefix => path === prefix || path.startsWith(prefix + "/"));
  const onboarding = path.startsWith("/onboarding/");
  const authPage = path === "/login" || path === "/signup";
  const status = user?.approvalStatus;
  const blocked = Boolean(user && logoutAll && user.role !== "super_admin");
  let redirect: string | null = null;

  // Keep protected children unmounted until the shared auth listener has resolved.
  // Firestore rules and server handlers must still authorise every operation.
  if (!loading && isPrivate) {
    if (!firebaseUser || blocked) redirect = "/login";
    else if (!user && !onboarding) redirect = "/onboarding/step-1";
    else if (user && status === "rejected" && (!onboarding || user.suspendedBy)) redirect = "/login";
    else if (user && (status === "pending" || status === "approved") && onboarding) redirect = "/feed";
    else if ((path.startsWith("/admin") || path.startsWith("/class-admin")) && status !== "approved") redirect = "/forbidden";
  }

  useEffect(() => {
    if (!firebaseReady || !firebaseUser) return;
    return onSnapshot(doc(db, "settings", "global"), snapshot => {
      setLogoutAll(snapshot.data()?.logoutAllUsers === true);
    }, () => setLogoutAll(false));
  }, [firebaseUser]);

  useEffect(() => {
    if (loading) return;
    if (blocked) {
      void signOut(auth).then(() => router.replace("/login?maintenance=restricted"));
      return;
    }
    if (redirect) router.replace(redirect);
    else if (authPage && (status === "approved" || status === "pending") &&
      sessionStorage.getItem("auth_in_progress") !== "true") router.replace("/feed");
  }, [loading, authPage, status, blocked, redirect, router]);

  if (isPrivate && (loading || redirect)) return (
    <div className="min-h-screen flex items-center justify-center bg-bg-base" role="status">
      <span className="sr-only">Checking your account…</span>
      <span className="w-8 h-8 border-4 border-brand border-t-transparent rounded-full animate-spin" />
    </div>
  );
  return <>{children}</>;
}

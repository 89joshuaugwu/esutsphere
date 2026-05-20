"use client";
import { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import { auth, db } from "@/lib/firebase";
import { onAuthStateChanged, signOut as firebaseSignOut } from "firebase/auth";
import { doc, getDoc, onSnapshot } from "firebase/firestore";

/**
 * Public routes that do NOT require authentication.
 * Per ESUT_SPHERE_AUTH.md §10: /, /login, /signup, /blog, /library, /profile are public.
 */
const PUBLIC_ROUTES = ["/", "/login", "/signup"];
const PUBLIC_PREFIXES = ["/blog", "/library", "/profile", "/explore"];

/**
 * Auth pages that logged-in users should be redirected away from.
 */
const AUTH_PAGES = ["/login", "/signup"];

/**
 * Onboarding routes — require Firebase auth but NOT approval.
 */
const ONBOARDING_PREFIXES = ["/onboarding"];

function isPublicRoute(pathname: string): boolean {
  if (PUBLIC_ROUTES.includes(pathname)) return true;
  return PUBLIC_PREFIXES.some(prefix => pathname.startsWith(prefix));
}

function isOnboardingRoute(pathname: string): boolean {
  return ONBOARDING_PREFIXES.some(prefix => pathname.startsWith(prefix));
}

export default function AuthProvider({ children }: { children: React.ReactNode }) {
  const [loading, setLoading] = useState(true);
  const router = useRouter();
  const pathname = usePathname();
  const [globalSettings, setGlobalSettings] = useState<{
    maintenanceMode?: boolean;
    disableUserActivity?: boolean;
    logoutAllUsers?: boolean;
  } | null>(null);

  // Subscribe to global settings
  useEffect(() => {
    const unsub = onSnapshot(doc(db, "settings", "global"), (snap) => {
      if (snap.exists()) {
        const data = snap.data();
        setGlobalSettings({
          maintenanceMode: data.maintenanceMode ?? false,
          disableUserActivity: data.disableUserActivity ?? false,
          logoutAllUsers: data.logoutAllUsers ?? false,
        });
      }
    });
    return () => unsub();
  }, []);

  // Kick users out dynamically if logoutAllUsers is triggered
  useEffect(() => {
    if (globalSettings?.logoutAllUsers && auth.currentUser) {
      const userRef = doc(db, "users", auth.currentUser.uid);
      getDoc(userRef).then((userDoc) => {
        if (userDoc.exists() && userDoc.data().role !== "super_admin") {
          firebaseSignOut(auth).then(() => {
            router.push("/login?maintenance=restricted");
          });
        }
      });
    }
  }, [globalSettings, router]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      // Prevent premature redirects during custom 2FA or Auth flows
      if (typeof window !== "undefined" && sessionStorage.getItem("auth_in_progress") === "true") {
        setLoading(false);
        return;
      }

      // ── No user ──────────────────────────────────────────
      if (!user) {
        // Public routes are accessible without auth
        if (isPublicRoute(pathname)) {
          setLoading(false);
          return;
        }
        // Onboarding routes without auth → back to login
        if (isOnboardingRoute(pathname)) {
          router.push("/login");
          setLoading(false);
          return;
        }
        // All other routes require auth → redirect to login
        router.push("/login");
        setLoading(false);
        return;
      }

      // ── User exists ──────────────────────────────────────
      try {
        const userDocRef = doc(db, "users", user.uid);
        const userDoc = await getDoc(userDocRef);

        if (!userDoc.exists()) {
          // New user — no Firestore doc yet → onboarding
          if (!isOnboardingRoute(pathname) && !isPublicRoute(pathname)) {
            router.push("/onboarding/step-1");
          }
        } else {
          const userData = userDoc.data();
          const status = userData.approvalStatus;
          const role = userData.role;

          // Block logins when logoutAllUsers is active
          if (globalSettings?.logoutAllUsers && role !== "super_admin") {
            await firebaseSignOut(auth);
            router.push("/login?maintenance=restricted");
            setLoading(false);
            return;
          }

          // Rejected → show rejection on login page
          if (status === "rejected" && pathname !== "/login") {
            router.push("/login");
          }
          // Pending → allow access to ALL pages (actions blocked by usePendingGuard)
          // Just redirect away from auth pages and onboarding
          else if (status === "pending") {
            if (AUTH_PAGES.includes(pathname) || isOnboardingRoute(pathname)) {
              router.push("/feed");
            }
          }
          // Approved → redirect away from auth pages and onboarding
          else if (status === "approved") {
            if (AUTH_PAGES.includes(pathname) || isOnboardingRoute(pathname)) {
              router.push("/feed");
            }
          }
        }
      } catch (error) {
        console.error("Auth check error:", error);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, [pathname, router, globalSettings]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-bg-base">
        <span className="w-8 h-8 border-4 border-brand border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return <>{children}</>;
}

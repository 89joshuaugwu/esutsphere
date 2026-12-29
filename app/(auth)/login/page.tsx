"use client";
import { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  signInWithPopup, signInWithEmailAndPassword,
  signOut as firebaseSignOut,
} from "firebase/auth";
import { auth, googleProvider, db, firebaseReady } from "@/lib/firebase";
import { doc, getDoc, onSnapshot } from "firebase/firestore";
import Link from "next/link";
import toast from "react-hot-toast";
import { Mail, Lock, Eye, EyeOff, ArrowRight } from "lucide-react";
import { AccountShell, GradeOption, ResetPassword } from "@/components/auth/AccountShell";
import OtpModal from "@/components/auth/OtpModal";


export default function LoginPage() {
  return <Suspense fallback={<div role="status" className="min-h-screen grid place-items-center">Loading sign in…</div>}><SignInForm /></Suspense>;
}
function SignInForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [rejectionData, setRejectionData] = useState<{ reason: string } | null>(null);
  
  // 2FA state
  const [show2faModal, setShow2faModal] = useState(false);
  const [pending2faEmail, setPending2faEmail] = useState("");
  const [pendingCredentials, setPendingCredentials] = useState<{ email: string; password: string } | null>(null);
  const [pendingGoogleUid, setPendingGoogleUid] = useState<string | null>(null);
  
  // Forgot password state
  const [showForgotModal, setShowForgotModal] = useState(false);
  // Maintenance state
  const [logoutAllUsers, setLogoutAllUsers] = useState(false);
  const maintenanceRestricted = useSearchParams().get("maintenance") === "restricted";
  const router = useRouter();

  useEffect(() => {
    if (!firebaseReady) return;
    const unsub = onSnapshot(doc(db, "settings", "global"), (snap) => {
      if (snap.exists()) {
        const data = snap.data();
        setLogoutAllUsers(data.logoutAllUsers ?? false);
      }
    }, () => {});
    return () => unsub();
  }, []);

  // Shared post-auth routing logic
  const handlePostAuth = async (uid: string) => {
    const userDocRef = doc(db, "users", uid);
    const userDoc = await getDoc(userDocRef);

    if (!userDoc.exists()) {
      router.push("/onboarding/step-1");
    } else {
      const userData = userDoc.data();
      if (userData.approvalStatus === "approved") {
        router.push("/feed");
      } else if (userData.approvalStatus === "pending") {
        router.push("/onboarding/pending");
      } else if (userData.approvalStatus === "rejected") {
        // Check if it's a suspension
        if (userData.suspendedBy) {
          await firebaseSignOut(auth);
          toast.error("This account is suspended. Contact campus support.");
        } else {
          setRejectionData({ reason: userData.rejectionReason || "No reason provided." });
        }
      }
    }
  };

  const handleGoogleSignIn = async () => {
    if (!firebaseReady) return toast.error("Account access is temporarily unavailable.");
    setIsGoogleLoading(true);
    sessionStorage.setItem("auth_in_progress", "true");
    try {
      const result = await signInWithPopup(auth, googleProvider);
      // Check 2FA for Google
      const userDoc = await getDoc(doc(db, "users", result.user.uid));
      if (userDoc.exists()) {
        const userData = userDoc.data();
        if (userData.twoFactorEnabled && userData.twoFactorMethods?.includes("google")) {
          const googleEmail = result.user.email || "";
          const uid = result.user.uid;
          await firebaseSignOut(auth);
          setPending2faEmail(googleEmail);
          setPendingGoogleUid(uid);
          setPendingCredentials(null);
          setShow2faModal(true);
          return; // Keep auth_in_progress active for OTP flow
        }
      }
      sessionStorage.removeItem("auth_in_progress");
      await handlePostAuth(result.user.uid);
    } catch (caught) {
      const error = caught as {code?:string;message?:string};
      sessionStorage.removeItem("auth_in_progress");
      if (error.code !== "auth/popup-closed-by-user") {
        toast.error(error.message || "Failed to sign in with Google");
      }
    } finally {
      setIsGoogleLoading(false);
    }
  };

  const handleEmailSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) return;
    if (!firebaseReady) return toast.error("Account access is temporarily unavailable.");
    setIsLoading(true);
    sessionStorage.setItem("auth_in_progress", "true");
    try {
      const result = await signInWithEmailAndPassword(auth, email, password);
      // Check 2FA
      const userDoc = await getDoc(doc(db, "users", result.user.uid));
      if (userDoc.exists()) {
        const userData = userDoc.data();
        if (userData.twoFactorEnabled && userData.twoFactorMethods?.includes("email")) {
          await firebaseSignOut(auth);
          setPending2faEmail(email);
          setPendingCredentials({ email, password });
          setPendingGoogleUid(null);
          setShow2faModal(true);
          return; // Keep auth_in_progress active for OTP flow
        }
      }
      sessionStorage.removeItem("auth_in_progress");
      await handlePostAuth(result.user.uid);
    } catch (caught) {
      const error = caught as {code?:string;message?:string};
      sessionStorage.removeItem("auth_in_progress");
      const code = error.code;
      if (code === "auth/user-not-found" || code === "auth/wrong-password" || code === "auth/invalid-credential") {
        toast.error("Invalid email or password.");
      } else {
        toast.error(error.message || "Failed to sign in");
      }
    } finally {
      setIsLoading(false);
    }
  };

  // After 2FA OTP verified — re-sign-in and navigate
  const handle2faVerified = async () => {
    setShow2faModal(false);
    toast.success("Identity verified!");
    try {
      if (pendingCredentials) {
        const result = await signInWithEmailAndPassword(auth, pendingCredentials.email, pendingCredentials.password);
        sessionStorage.removeItem("auth_in_progress");
        await handlePostAuth(result.user.uid);
      } else if (pendingGoogleUid) {
        const result = await signInWithPopup(auth, googleProvider);
        if (result.user.uid !== pendingGoogleUid) { await firebaseSignOut(auth); throw new Error("Account changed"); }
        sessionStorage.removeItem("auth_in_progress");
        await handlePostAuth(result.user.uid);
      }
    } catch {
      sessionStorage.removeItem("auth_in_progress");
      toast.error("Sign-in failed after verification. Please try again.");
    }
  };

  return (
    <AccountShell>
      {/* 2FA OTP Modal */}
      <OtpModal
        isOpen={show2faModal}
        onClose={() => {
          setShow2faModal(false);
          setPendingCredentials(null);
          setPendingGoogleUid(null);
          sessionStorage.removeItem("auth_in_progress");
        }}
        onVerified={handle2faVerified}
        email={pending2faEmail}
        purpose="two_factor"
        title="Two-Factor Verification"
        description="Enter the code sent to"
      />

      {showForgotModal && <ResetPassword initialEmail={email} close={() => setShowForgotModal(false)} />}
          {/* Rejection card */}
          {rejectionData && (
            <div className="bg-error/[0.08] border border-error/25 rounded-2xl p-6 mb-6" style={{ animation: "card-enter 0.4s 0.1s both" }}>
              <h3 className="text-base font-bold text-error mb-2">Account Not Approved</h3>
              <p className="text-sm text-text-muted leading-[22px] mb-4">
                Your account was not approved. Reason: {rejectionData.reason}
                <br />You may re-submit with corrected information.
              </p>
              <Link
                href="/onboarding/step-3"
                className="inline-flex items-center gap-2 text-sm font-semibold text-error border border-error/30 rounded-lg px-4 py-2 hover:bg-error/10 transition-colors"
              >
                Re-apply
              </Link>
            </div>
          )}

          {(logoutAllUsers || maintenanceRestricted) && (
            <div className="bg-error/[0.08] border border-error/25 rounded-2xl p-5 mb-6" style={{ animation: "card-enter 0.4s 0.1s both" }}>
              <h3 className="text-sm font-bold text-error mb-1">Restricted Access</h3>
              <p className="text-xs text-text-muted leading-[18px]">
                The platform is currently under maintenance. Only super administrators can log in.
              </p>
            </div>
          )}

          <h1 className="text-[26px] font-bold text-text-primary mb-1.5">Welcome back</h1>
          <p className="text-sm text-text-muted mb-8">Sign in to catch up with your class.</p>

          <GradeOption />
          <button
            onClick={handleGoogleSignIn}
            disabled={isGoogleLoading}
            className="google-button"
          >
            {isGoogleLoading ? (
              <span className="w-5 h-5 border-2 border-[#0F0F1A] border-t-transparent rounded-full animate-spin" />
            ) : (
              <svg viewBox="0 0 24 24" className="w-5 h-5">
                <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
                <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
                <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
              </svg>
            )}
            Continue with Google
          </button>

          <div className="auth-rule">or continue with email</div>
          {/* Email Form */}
          <form onSubmit={handleEmailSignIn} className="space-y-4">
            <div>
              <label htmlFor="email" className="block text-[13px] font-medium text-text-secondary mb-1.5">Email</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-text-disabled absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="email"
                  required id="email" autoComplete="email" value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder="you@esut.edu.ng"
                  className="w-full h-12 bg-white/[0.04] border border-white/10 rounded-[10px] text-text-primary text-sm pl-10 pr-4 outline-hidden focus:border-brand focus:shadow-[0_0_0_3px_rgba(91,82,242,0.15)] focus:bg-[rgba(91,82,242,0.04)] transition-all placeholder:text-text-disabled"
                />
              </div>
            </div>

            <div>
              <label htmlFor="password" className="block text-[13px] font-medium text-text-secondary mb-1.5">Password</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-text-disabled absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type={showPassword ? "text" : "password"}
                  required id="password" autoComplete="current-password" value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full h-12 bg-white/[0.04] border border-white/10 rounded-[10px] text-text-primary text-sm pl-10 pr-12 outline-hidden focus:border-brand focus:shadow-[0_0_0_3px_rgba(91,82,242,0.15)] focus:bg-[rgba(91,82,242,0.04)] transition-all placeholder:text-text-disabled"
                />
                <button
                  type="button"
                  aria-label={showPassword ? "Hide password" : "Show password"} onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-text-disabled hover:text-text-muted transition-colors"
                >
                  {showPassword ? <EyeOff className="w-[18px] h-[18px]" /> : <Eye className="w-[18px] h-[18px]" />}
                </button>
              </div>
              <div className="text-right mt-1">
                <button type="button" onClick={() => { setShowForgotModal(true); }} className="text-[13px] font-medium text-brand hover:text-brand-light transition-colors">
                  Forgot password?
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading || !email || !password}
              className="w-full h-[52px] bg-[linear-gradient(135deg,#5B52F2,#7168F5)] text-white text-[15px] font-bold rounded-xl flex items-center justify-center gap-2 shadow-[0_8px_24px_rgba(91,82,242,0.35)] hover:-translate-y-[2px] hover:shadow-[0_12px_36px_rgba(91,82,242,0.5)] transition-all disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:translate-y-0 disabled:shadow-none"
            >
              {isLoading ? (
                <span className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                <>
                  Sign in <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          {/* Switch */}
          <p className="text-center text-sm text-text-muted mt-5">
            Don&apos;t have an account?{" "}
            <Link href="/signup" className="text-brand font-semibold hover:text-brand-light transition-colors">
              Sign up
            </Link>
          </p>
    </AccountShell>
  );
}

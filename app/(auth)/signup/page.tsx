"use client";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { signInWithPopup, createUserWithEmailAndPassword } from "firebase/auth";
import { auth, googleProvider, db, firebaseReady } from "@/lib/firebase";
import { doc, getDoc, onSnapshot } from "firebase/firestore";
import Link from "next/link";
import toast from "react-hot-toast";
import { Mail, Lock, Eye, EyeOff, ArrowRight, User } from "lucide-react";
import { AccountShell, GradeOption } from "@/components/auth/AccountShell";
import OtpModal from "@/components/auth/OtpModal";

export default function SignupPage() {
  const [selectedRole, setSelectedRole] = useState<"student" | "lecturer">("student");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [showOtpModal, setShowOtpModal] = useState(false);
  const [pendingUid, setPendingUid] = useState<string | null>(null);
  const [maintenanceMode, setMaintenanceMode] = useState(false);
  const [registrationOpen, setRegistrationOpen] = useState(true);
  const router = useRouter();

  useEffect(() => {
    if (!firebaseReady) return;
    const unsub = onSnapshot(doc(db, "settings", "global"), (snap) => {
      if (snap.exists()) {
        const data = snap.data();
        setMaintenanceMode(data.maintenanceMode ?? false);
        setRegistrationOpen(data.registrationOpen ?? true);
      }
    }, () => {});
    return () => unsub();
  }, []);

  const handlePostAuth = async (uid: string) => {
    const userDocRef = doc(db, "users", uid);
    const userDoc = await getDoc(userDocRef);
    if (!userDoc.exists()) {
      // Store selected role in sessionStorage for step-1
      sessionStorage.setItem("esutsphere_signup_role", selectedRole);
      router.push("/onboarding/step-1");
    } else {
      const userData = userDoc.data();
      if (userData.approvalStatus === "approved") router.push("/feed");
      else if (userData.approvalStatus === "pending") router.push("/onboarding/pending");
      else router.push("/login");
    }
  };

  const handleGoogleSignUp = async () => {
    if (!registrationOpen || maintenanceMode) {
      toast.error("Registration is temporarily closed.");
      return;
    }
    if (!firebaseReady) return toast.error("Account access is temporarily unavailable.");
    setIsGoogleLoading(true);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      await handlePostAuth(result.user.uid);
    } catch (caught) {
      const error = caught as {code?:string;message?:string};
      if (error.code !== "auth/popup-closed-by-user") {
        toast.error(error.message || "Failed to sign up with Google");
      }
    } finally {
      setIsGoogleLoading(false);
    }
  };

  const handleEmailSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!registrationOpen || maintenanceMode) {
      toast.error("Registration is temporarily closed.");
      return;
    }
    if (password !== confirmPassword) {
      toast.error("Passwords do not match.");
      return;
    }
    if (password.length < 6) {
      toast.error("Password must be at least 6 characters.");
      return;
    }
    if (!firebaseReady) return toast.error("Account access is temporarily unavailable.");
    setIsLoading(true);
    try {
      const result = await createUserWithEmailAndPassword(auth, email, password);
      sessionStorage.setItem("esutsphere_signup_role", selectedRole);
      sessionStorage.setItem("esutsphere_signup_name", fullName);
      // Show OTP verification modal instead of immediately redirecting
      setPendingUid(result.user.uid);
      setShowOtpModal(true);
    } catch (caught) {
      const error = caught as {code?:string;message?:string};
      if (error.code === "auth/email-already-in-use") {
        toast.error("An account with this email already exists. Try signing in.");
      } else {
        toast.error(error.message || "Failed to create account");
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleOtpVerified = async () => {
    setShowOtpModal(false);
    toast.success("Email verified successfully! 🎉");
    if (pendingUid) {
      await handlePostAuth(pendingUid);
    }
  };

  return (
    <AccountShell>
      {/* Email Verification OTP Modal */}
      <OtpModal
        isOpen={showOtpModal}
        onClose={() => setShowOtpModal(false)}
        onVerified={handleOtpVerified}
        email={email}
        purpose="email_verification"
        displayName={fullName}
        title="Verify Your Email"
        description="We sent a 6-digit code to"
      />
          <h1 className="text-[26px] font-bold text-text-primary mb-1.5">Create an account</h1>
          <p className="text-sm text-text-muted mb-7">Join your classmates and lecturers at ESUT.</p>

          {(!registrationOpen || maintenanceMode) && (
            <div className="bg-error/[0.08] border border-error/25 rounded-2xl p-5 mb-6">
              <h3 className="text-sm font-bold text-error mb-1">Registration Suspended</h3>
              <p className="text-xs text-text-muted leading-[18px]">
                Registration is temporarily closed for maintenance. Please check back later.
              </p>
            </div>
          )}

          <GradeOption />
          <button
            onClick={handleGoogleSignUp}
            disabled={isGoogleLoading || !registrationOpen || maintenanceMode}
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
          <div className="role-picker" role="group" aria-label="Account type">
            {(["student","lecturer"] as const).map(role =>
              <button type="button" key={role} aria-pressed={selectedRole === role}
                onClick={()=>setSelectedRole(role)}>{role === "student" ? "Student" : "Lecturer"}</button>)}
          </div>
          {/* Email Form */}
          <form onSubmit={handleEmailSignUp} className="space-y-3.5">
            <div>
              <label htmlFor="fullName" className="block text-[13px] font-medium text-text-secondary mb-1.5">Full Name</label>
              <div className="relative">
                <User className="w-4 h-4 text-text-disabled absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  id="fullName" autoComplete="name" value={fullName}
                  onChange={e => setFullName(e.target.value)}
                  placeholder="Your full name"
                  required
                  className="w-full h-12 bg-white/[0.04] border border-white/10 rounded-[10px] text-text-primary text-sm pl-10 pr-4 outline-hidden focus:border-brand focus:shadow-[0_0_0_3px_rgba(91,82,242,0.15)] transition-all placeholder:text-text-disabled"
                />
              </div>
            </div>

            <div>
              <label htmlFor="email" className="block text-[13px] font-medium text-text-secondary mb-1.5">Email</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-text-disabled absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="email"
                  id="email" autoComplete="email" value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder="you@esut.edu.ng"
                  required
                  className="w-full h-12 bg-white/[0.04] border border-white/10 rounded-[10px] text-text-primary text-sm pl-10 pr-4 outline-hidden focus:border-brand focus:shadow-[0_0_0_3px_rgba(91,82,242,0.15)] transition-all placeholder:text-text-disabled"
                />
              </div>
            </div>

            <div>
              <label htmlFor="password" className="block text-[13px] font-medium text-text-secondary mb-1.5">Password</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-text-disabled absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type={showPassword ? "text" : "password"}
                  id="password" autoComplete="new-password" value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="Create a password"
                  required
                  minLength={6}
                  className="w-full h-12 bg-white/[0.04] border border-white/10 rounded-[10px] text-text-primary text-sm pl-10 pr-12 outline-hidden focus:border-brand focus:shadow-[0_0_0_3px_rgba(91,82,242,0.15)] transition-all placeholder:text-text-disabled"
                />
                <button type="button" aria-label={showPassword ? "Hide password" : "Show password"} onClick={() => setShowPassword(!showPassword)} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-text-disabled hover:text-text-muted transition-colors">
                  {showPassword ? <EyeOff className="w-[18px] h-[18px]" /> : <Eye className="w-[18px] h-[18px]" />}
                </button>
              </div>
            </div>

            <div>
              <label htmlFor="confirmPassword" className="block text-[13px] font-medium text-text-secondary mb-1.5">Confirm Password</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-text-disabled absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type={showConfirm ? "text" : "password"}
                  id="confirmPassword" autoComplete="new-password" value={confirmPassword}
                  onChange={e => setConfirmPassword(e.target.value)}
                  placeholder="Confirm your password"
                  required
                  className={`w-full h-12 bg-white/[0.04] border rounded-[10px] text-text-primary text-sm pl-10 pr-12 outline-hidden focus:shadow-[0_0_0_3px_rgba(91,82,242,0.15)] transition-all placeholder:text-text-disabled ${
                    confirmPassword && confirmPassword !== password
                      ? "border-error focus:border-error"
                      : "border-white/10 focus:border-brand"
                  }`}
                />
                <button type="button" aria-label={showConfirm ? "Hide confirmation" : "Show confirmation"} onClick={() => setShowConfirm(!showConfirm)} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-text-disabled hover:text-text-muted transition-colors">
                  {showConfirm ? <EyeOff className="w-[18px] h-[18px]" /> : <Eye className="w-[18px] h-[18px]" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading || !email || !password || !fullName || password !== confirmPassword || !registrationOpen || maintenanceMode}
              className="w-full h-[52px] bg-[linear-gradient(135deg,#5B52F2,#7168F5)] text-white text-[15px] font-bold rounded-xl flex items-center justify-center gap-2 shadow-[0_8px_24px_rgba(91,82,242,0.35)] hover:-translate-y-[2px] hover:shadow-[0_12px_36px_rgba(91,82,242,0.5)] transition-all disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:translate-y-0 disabled:shadow-none mt-2"
            >
              {isLoading ? (
                <span className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                <><ArrowRight className="w-4 h-4" /> Create Account</>
              )}
            </button>
          </form>

          {/* Terms */}
          <p className="text-center text-xs text-text-disabled leading-[18px] mt-4">
            By creating an account, you agree to our{" "}
            <a href="/terms" className="text-brand">Terms of Service</a> and{" "}
            <a href="/privacy" className="text-brand">Privacy Policy</a>.
          </p>

          {/* Switch */}
          <p className="text-center text-sm text-text-muted mt-5">
            Already have an account?{" "}
            <Link href="/login" className="text-brand font-semibold hover:text-brand-light transition-colors">
              Sign in
            </Link>
          </p>
    </AccountShell>
  );
}

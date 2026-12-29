"use client";
import Image from "next/image";
import { useRef, useState } from "react";
import { sendPasswordResetEmail } from "firebase/auth";
import { X, Loader2 } from "lucide-react";
import { auth, firebaseReady } from "@/lib/firebase";
import Logo from "@/components/ui/Logo";
import { ThemeButton } from "@/hooks/useTheme";
import { CampusArt } from "@/components/landing/HeroSection";
import toast from "react-hot-toast";

export function AccountShell({children}: {children:React.ReactNode}) {
  return <main className="account-shell">
    <div className="auth-story">
      <div className="auth-bar"><Logo href="/" /><ThemeButton /></div>
      <div className="auth-visual">
        <h2>Your campus, <em>connected.</em></h2>
        <CampusArt />
      </div>
      <p>AcadeSphere · ESUT community</p>
    </div>
    <section className="auth-form">
      <div className="auth-content">{children}</div>
    </section>
  </main>;
}

export function GradeOption() {
  return <button type="button" disabled aria-disabled="true" className="grade-button" aria-label="Continue with AcadeGrade Soon">
    <Image src="/brand/acadegrade.svg" unoptimized width={28} height={28} alt="" />
    Continue with AcadeGrade <span>Soon</span>
  </button>;
}

export function ResetPassword({initialEmail, close}:{initialEmail:string;close:()=>void}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [email, setEmail] = useState(initialEmail);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  async function submit(event:React.FormEvent) {
    event.preventDefault();
    if (busy || !email.trim()) return;
    if (!firebaseReady) { toast.error("Password reset is temporarily unavailable."); return; }
    setBusy(true);
    try {
      await sendPasswordResetEmail(auth, email.trim());
      setSent(true);
    } catch (error) {
      if (error instanceof Error && "code" in error && error.code === "auth/user-not-found") setSent(true);
      else toast.error("We couldn’t send a reset link. Please try again later.");
    } finally { setBusy(false); }
  }
  return <dialog ref={node=>{dialog.current=node; if (node && !node.open) node.showModal();}} className="study-dialog reset-dialog" aria-labelledby="reset-title" onClose={close}>
    <article>
      <div className="dialog-top"><Logo size="sm"/><button type="button" aria-label="Close password reset" onClick={()=>dialog.current?.close()}><X size={20}/></button></div>
      <h2 id="reset-title">{sent ? "Check your inbox" : "Reset your password"}</h2>
      {sent ? <><p role="status">If this email matches an account, you’ll receive a link to choose a new password.</p><button type="button" className="action primary mt-5" onClick={close}>Back to sign in</button></> :
        <form onSubmit={submit}>
          <p>Enter the email address you use for AcadeSphere. We’ll send a password reset link.</p>
          <label htmlFor="reset-email">Email address</label>
          <input type="email" autoComplete="email" value={email} id="reset-email" required onChange={e=>setEmail(e.target.value)} />
          <button type="submit" disabled={busy} className="action primary mt-5">{busy ? <Loader2 className="animate-spin" aria-label="Sending"/> : "Send reset link"}</button>
        </form>}
    </article>
  </dialog>;
}

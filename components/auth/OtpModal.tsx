"use client";
import { Sheet } from "@/components/ui/Workspace";
import { accountFetch } from "@/lib/api-client";
import { useState, useRef, useEffect, useEffectEvent } from "react";
import { MailCheck, MailWarning, Loader2 } from "lucide-react";

interface OtpModalProps {
  isOpen: boolean;
  onClose: () => void;
  onVerified: () => void | Promise<void>;
  email: string;
  purpose: "email_verification" | "two_factor" | "link_password";
  displayName?: string;
  title?: string;
  description?: string;
}

export default function OtpModal(props: OtpModalProps) {
  if (!props.isOpen) return null;
  return <Challenge key={props.email + props.purpose} {...props} />;
}

function Challenge({ title, onClose, onVerified, email, purpose, displayName, description }: OtpModalProps) {
  const [code, setCode] = useState("");
  const [sending, setSending] = useState(true);
  const [checking, setChecking] = useState(false);
  const [sent, setSent] = useState(0);
  const [error, setError] = useState("");
  const [remaining, setRemaining] = useState(0);
  const [cooldown, setCooldown] = useState(0);
  const field = useRef<HTMLInputElement>(null);
  const expiry = useRef(0);
  const cooldownEnd = useRef(0);
  const current = useRef<AbortController | null>(null);

  useEffect(() => {
    const refresh = () => {
      setRemaining(Math.max(0, Math.ceil((expiry.current - Date.now()) / 1000)));
      setCooldown(Math.max(0, Math.ceil((cooldownEnd.current - Date.now()) / 1000)));
    };
    const timer = window.setInterval(refresh, 1000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
      current.current?.abort();
    };
  }, []);

  async function request(action: "send" | "verify", signal: AbortSignal) {
    const send = purpose === "two_factor" ? fetch : accountFetch;
    const resp = await send(action === "send" ? "/api/send-otp" : "/api/verify-otp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal,
      body: JSON.stringify({ purpose, email, ...(action === "send" ? { displayName } : { code }) }),
    });
    const data = await resp.json().catch(() => null);
    if (!resp.ok || data?.success !== true || (action === "verify" && data?.verified !== true)) {
      if (resp.status === 429) throw new Error("Too many attempts. Wait a few minutes before trying again.");
      if (action === "send" && resp.status === 503) {
        const ref = typeof data?.error === "string" ? data.error.match(/\(M0[12]\)$/)?.[0] : null;
        throw new Error(
          "Verification email is unavailable. Contact support for help signing in." + (ref ? " " + ref : ""),
        );
      }
      if (action === "send" && [502, 504].includes(resp.status))
        throw new Error("Email delivery failed. Please try again in a few minutes.");
      if (action === "verify" && resp.status === 400)
        throw new Error("That code is incorrect or expired. Check your email or request a new code.");
      throw new Error(
        action === "send"
          ? "We couldn’t send a code. Please try again."
          : "We couldn’t verify your code. Please try again.",
      );
    }
    return data;
  }
  async function deliver() {
    if (current.current || sent >= 3 || cooldown > 0) return;
    const controller = new AbortController();
    current.current = controller;
    setSending(true);
    setCode("");
    setError("");
    expiry.current = 0;
    setRemaining(0);
    try {
      const data = await request("send", controller.signal);
      if (controller.signal.aborted) return;
      const now = Date.now();
      const stamp = Date.parse(data.expiresAt);
      expiry.current = Number.isFinite(stamp) ? stamp : now + 600000;
      cooldownEnd.current = now + 60000;
      setRemaining(Math.max(0, Math.ceil((expiry.current - now) / 1000)));
      setCooldown(60);
      setSent((n) => n + 1);
      requestAnimationFrame(() => field.current?.focus());
    } catch (err) {
      if (!controller.signal.aborted)
        setError(
          err instanceof Error && err.name === "Error"
            ? err.message
            : "We couldn’t send a code. Check your connection and retry.",
        );
    } finally {
      current.current = null;
      setSending(false);
    }
  }
  const initial = useEffectEvent(() => {
    void deliver();
  });
  useEffect(() => {
    const timer = window.setTimeout(() => initial(), 0);
    return () => clearTimeout(timer);
  }, []);

  async function verify(e: React.FormEvent) {
    e.preventDefault();
    if (current.current || expiry.current <= Date.now() || code.length !== 6) return;
    const controller = new AbortController();
    current.current = controller;
    setError("");
    setChecking(true);
    try {
      await request("verify", controller.signal);
      if (!controller.signal.aborted) await onVerified();
    } catch (err) {
      if (controller.signal.aborted) return;
      setError(
        err instanceof Error && err.name === "Error" ? err.message : "Check your connection and retry.",
      );
      setCode("");
      requestAnimationFrame(() => field.current?.focus());
    } finally {
      current.current = null;
      setChecking(false);
    }
  }
  const ready = remaining > 0 && !sending;
  return (
    <Sheet compact label={title || "Verify your email"} close={onClose}>
      <form className="otp-content" onSubmit={verify}>
        {sending ? (
          <Loader2 size={30} className="animate-spin" />
        ) : ready ? (
          <MailCheck size={32} />
        ) : (
          <MailWarning size={32} />
        )}
        <p role="status">
          {sending
            ? "Requesting a verification code for"
            : ready
              ? description || "Enter the six-digit code sent to"
              : sent && !error
                ? "The code has expired for"
                : "Verify this email address"}
          <strong>{email}</strong>
        </p>
        {ready && (
          <>
            <input
              ref={field}
              inputMode="numeric"
              autoComplete="one-time-code"
              aria-label="Six-digit verification code"
              placeholder="000000"
              value={code}
              maxLength={12}
              readOnly={checking}
              required
              pattern="[0-9]{6}"
              onChange={(e) => {
                setCode(e.currentTarget.value.replace(/\D/g, "").slice(0, 6));
                setError("");
              }}
            />
            <p>
              Code expires in {Math.floor(remaining / 60)}:{String(remaining % 60).padStart(2, "0")}
            </p>
            <button type="submit" disabled={checking || code.length !== 6} className="ws-btn">
              {checking ? "Verifying…" : "Verify code"}
            </button>
          </>
        )}
        {error && (
          <p role="alert">
            {error}
            {error.includes("Contact support") && (
              <>
                {" "}
                <a className="underline" href="/contact">
                  Get help
                </a>
              </>
            )}
          </p>
        )}
        {!sending &&
          (sent < 3 ? (
            <button
              type="button"
              disabled={checking || cooldown > 0}
              className="ws-btn soft"
              onClick={deliver}
            >
              {cooldown ? `Resend in ${cooldown}s` : ready ? "Resend code" : "Send code"}
            </button>
          ) : (
            <p>You’ve requested three codes. Use the latest code or try again later.</p>
          ))}
      </form>
    </Sheet>
  );
}

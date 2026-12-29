"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useToasterStore } from "react-hot-toast";
import { createPortal } from "react-dom";
import type { LucideIcon } from "lucide-react";
import { X } from "lucide-react";

export function Person({ name, src, size = 38 }: { name: string; src?: string; size?: number }) {
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((s) => s[0])
    .join("")
    .toUpperCase();
  return (
    <span className="person" aria-hidden style={{ width: size, height: size, fontSize: size * 0.36 }}>
      {initials || "A"}
      {src && (
        <img
          alt=""
          src={src}
          onError={(e) => {
            e.currentTarget.hidden = true;
          }}
        />
      )}
    </span>
  );
}

export function SectionHead({
  title,
  description,
  children,
  art,
}: {
  title: string;
  description?: string;
  children?: ReactNode;
  art?: "library" | "chat" | "blog" | "explore";
}) {
  return (
    <div className="section-head">
      {art && <img width="64" height="64" alt="" src={`/images/${art}.webp`} />}
      <div>
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {children}
    </div>
  );
}

export function Empty({
  icon: Icon,
  title,
  hint,
  children,
}: {
  icon: LucideIcon;
  title: string;
  hint?: string;
  children?: ReactNode;
}) {
  return (
    <div className="ws-empty">
      <span>
        <Icon size={26} />
      </span>
      <h2>{title}</h2>
      {hint && <p>{hint}</p>}
      {children}
    </div>
  );
}

// Native modal dialogs make page-level notifications inert. Mirror new errors inside the dialog.
function DialogError() {
  const [opened] = useState(() => Date.now());
  const { toasts } = useToasterStore();
  const error = toasts.find(
    (t) => t.createdAt >= opened && t.visible && t.type === "error" && typeof t.message === "string",
  );
  return error ? (
    <p className="sheet-error" role="alert">
      {String(error.message)}
    </p>
  ) : null;
}

export function Sheet({
  label,
  children,
  close,
  compact = false,
}: {
  label: string;
  children: ReactNode;
  close: () => void;
  compact?: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);
  if (typeof document === "undefined") return null;
  return createPortal(
    <dialog
      className={`ws-sheet${compact ? " compact" : ""}`}
      ref={dialog}
      aria-label={label}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === dialog.current) close();
      }}
    >
      <div>
        <header>
          <h2>{label}</h2>
          <button type="button" className="ws-circle" aria-label="Close dialog" onClick={close}>
            <X size={20} />
          </button>
        </header>
        <DialogError />
        <div className="ws-inner">{children}</div>
      </div>
    </dialog>,
    document.body,
  );
}

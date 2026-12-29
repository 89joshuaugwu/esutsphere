"use client";
import { LoadIssue } from "@/components/admin/Overview";
import { Empty, SectionHead, Person, Sheet } from "@/components/ui/Workspace";
import { useReviewFile } from "@/hooks/useReviewFile";
import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { getAllPendingUsers, approveUser, rejectUser } from "@/lib/admin";
import type { User } from "@/types";
import { Check, X, Eye, FileText, Clock, Loader2, Search } from "lucide-react";
import toast from "react-hot-toast";

const REJECTION_REASONS = [
  "Document unreadable — please resubmit with a clearer photo",
  "Incorrect document — please upload your ESUT admission letter",
  "Matric number does not match document",
  "Duplicate account detected",
];

export default function ApprovalsPage() {
  const { user: admin } = useAuth();
  const [now] = useState(() => Date.now());
  const [pending, setPending] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [rejectModal, setRejectModal] = useState<User | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [customReason, setCustomReason] = useState("");
  const [processing, setProcessing] = useState<string | null>(null);
  const [documentModal, setDocumentModal] = useState<User | null>(null);
  const reviewUrl = useReviewFile(documentModal);
  const [searchQuery, setSearchQuery] = useState("");

  const [approve, setApprove] = useState<User | null>(null);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const [bulk, setBulk] = useState(false);
  const [more, setMore] = useState(false);
  const [cursor, setCursor] = useState<Awaited<ReturnType<typeof getAllPendingUsers>>["lastDoc"]>(null);
  const loadNext = async () => {
    if (more || !cursor) return;
    setMore(true);
    try {
      const res = await getAllPendingUsers(cursor);
      setPending((old) => [...old, ...res.users.filter((u) => !old.some((other) => other.uid === u.uid))]);
      setCursor(res.users.length === 20 ? res.lastDoc : null);
    } catch {
      toast.error("Couldn’t load more applications. Try again.");
    } finally {
      setMore(false);
    }
  };
  useEffect(() => {
    let active = true;
    getAllPendingUsers()
      .then((res) => {
        if (active) {
          setPending(res.users);
          setCursor(res.users.length === 20 ? res.lastDoc : null);
          setLoading(false);
        }
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [retry]);
  useEffect(() => {
    if (!loading && location.hash.startsWith("#application-")) {
      const card = document.getElementById(location.hash.slice(1));
      card?.focus({ preventScroll: true });
      card?.scrollIntoView({ block: "start" });
    }
  }, [loading]);

  const filtered = searchQuery
    ? pending.filter(
        (u) =>
          u.displayName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
          u.matricNumber?.toLowerCase().includes(searchQuery.toLowerCase()) ||
          u.department?.toLowerCase().includes(searchQuery.toLowerCase()),
      )
    : pending;

  const handleApprove = async (u: User) => {
    if (!admin) return;
    setProcessing(u.uid);
    try {
      await approveUser(u.uid, admin.uid, admin.displayName, admin.role as "super_admin");
      toast.success(`${u.displayName} approved successfully!`);
      setPending((prev) => prev.filter((p) => p.uid !== u.uid));
      setSelected((old) => {
        const next = new Set(old);
        next.delete(u.uid);
        return next;
      });
    } catch {
      toast.error("Failed to approve user");
    } finally {
      setProcessing(null);
    }
  };

  const handleReject = async () => {
    if (!rejectModal || !admin) return;
    const reason = rejectReason === "custom" ? customReason : rejectReason;
    if (!reason) {
      toast.error("Please select a rejection reason");
      return;
    }
    setProcessing(rejectModal.uid);
    try {
      await rejectUser(rejectModal.uid, reason, admin.uid, admin.displayName, admin.role as "super_admin");
      toast.success(`${rejectModal.displayName} rejected`);
      setPending((prev) => prev.filter((p) => p.uid !== rejectModal.uid));
      setSelected((old) => {
        const next = new Set(old);
        next.delete(rejectModal.uid);
        return next;
      });
      setRejectModal(null);
      setRejectReason("");
      setCustomReason("");
    } catch {
      toast.error("Failed to reject user");
    } finally {
      setProcessing(null);
    }
  };

  const handleBulkApprove = async () => {
    if (!admin || selected.size === 0) return;
    const toApprove = pending.filter((u) => selected.has(u.uid));
    if (!toApprove.length || processing) return;
    setProcessing("bulk");
    const approved = new Set<string>();
    for (const u of toApprove) {
      try {
        await approveUser(u.uid, admin.uid, admin.displayName, admin.role as "super_admin");
        approved.add(u.uid);
      } catch {
        /* Retain failed applications for retry. */
      }
    }
    if (approved.size)
      toast.success(`${approved.size} ${approved.size === 1 ? "account" : "accounts"} approved`);
    if (approved.size !== toApprove.length) toast.error("Some applications could not be approved.");
    setPending((prev) => prev.filter((p) => !approved.has(p.uid)));
    setSelected(new Set());
    setProcessing(null);
    setBulk(false);
  };

  const toggleSelect = (uid: string) => {
    const s = new Set(selected);
    if (s.has(uid)) s.delete(uid);
    else s.add(uid);
    setSelected(s);
  };

  const formatDate = (ts: { seconds?: number }) => {
    if (!ts?.seconds) return "—";
    const d = new Date(ts.seconds * 1000);
    const diff = now - d.getTime();
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    if (days === 0) return "Today";
    if (days === 1) return "Yesterday";
    return `${days} days ago`;
  };

  if (failed)
    return (
      <LoadIssue
        retry={() => {
          setFailed(false);
          setRetry((n) => n + 1);
        }}
      />
    );
  if (loading) {
    return (
      <div className="flex items-center justify-center py-32">
        <Loader2 className="w-8 h-8 text-brand animate-spin" />
      </div>
    );
  }

  return (
    <div style={{ animation: "card-enter 0.4s both" }}>
      <SectionHead
        title="Review applications"
        description={`${pending.length}${cursor ? "+" : ""} awaiting verification. Check each applicant’s details and document.`}
      />
      {/* Filters */}
      <div className="flex items-center gap-3 flex-wrap mb-5">
        <div className="relative flex-1 min-w-[200px] max-w-[360px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-disabled" />
          <input
            type="search"
            aria-label="Search applications"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setSelected(new Set());
            }}
            placeholder="Search by name, matric, department..."
            className="w-full h-[38px] pl-9 pr-3 rounded-[9px] bg-white/[0.05] border border-[var(--line)] text-[13px] text-text-primary placeholder:text-text-disabled focus:border-brand/50 outline-hidden transition-all"
          />
        </div>
        {selected.size > 0 && (
          <div className="flex gap-2 ml-auto">
            <button
              onClick={() => setBulk(true)}
              className="h-[38px] px-4 rounded-[9px] text-[13px] font-semibold flex items-center gap-2 transition-all bg-success/15 border border-success/30 text-success hover:bg-success/[0.22]"
            >
              <Check className="w-4 h-4" /> Approve {selected.size}
            </button>
            <button
              onClick={() => setSelected(new Set())}
              className="h-[38px] px-3 rounded-[9px] text-[13px] text-text-disabled hover:text-text-primary transition-colors"
            >
              Clear
            </button>
          </div>
        )}
      </div>

      {/* Approval Cards */}
      {filtered.length === 0 ? (
        <Empty
          icon={searchQuery ? Search : Check}
          title={searchQuery ? "No matching applications" : "No applications waiting"}
          hint={
            searchQuery
              ? "Try a different name or matric number."
              : "New applications will appear here for review."
          }
        >
          {searchQuery && (
            <button className="ws-btn soft" onClick={() => setSearchQuery("")}>
              Clear search
            </button>
          )}
        </Empty>
      ) : (
        <div className="space-y-3">
          {filtered.map((u, i) => (
            <div
              key={u.uid}
              id={"application-" + u.uid}
              tabIndex={-1}
              className={`rounded-2xl p-5 transition-all ${selected.has(u.uid) ? "border-brand/[0.35] bg-brand/[0.04]" : "hover:border-[var(--line)]"}`}
              style={{
                background: "var(--surface)",
                border: `1px solid ${selected.has(u.uid) ? "rgba(91,82,242,0.35)" : "rgba(255,255,255,0.08)"}`,
                animation: `card-enter 0.35s ${Math.min(i, 4) * 40}ms both`,
              }}
            >
              {/* Header Row */}
              <div className="review-person">
                <input
                  type="checkbox"
                  aria-label={"Select " + u.displayName}
                  checked={selected.has(u.uid)}
                  onChange={() => toggleSelect(u.uid)}
                  className="w-4 h-4 rounded accent-brand mt-1 cursor-pointer shrink-0"
                />
                <Person name={u.displayName || u.username} src={u.profilePicture} />
                <div className="flex-1 min-w-0">
                  <p className="text-[15px] font-bold text-text-primary mb-0.5">{u.displayName}</p>
                  <p className="text-[13px] text-text-muted mb-1.5">@{u.username}</p>
                  <div className="flex gap-1.5 flex-wrap">
                    <span className="text-xs font-semibold px-2 py-[3px] rounded-full bg-cyan/10 text-cyan border border-cyan/20">
                      {u.department}
                    </span>
                    <span className="text-xs font-semibold px-2 py-[3px] rounded-full bg-brand/10 text-brand-light border border-brand/20">
                      {u.currentLevel}
                    </span>
                  </div>
                </div>
                <span className="text-xs font-medium px-2 py-[3px] rounded-full bg-white/[0.04] text-text-disabled border border-[var(--line)] shrink-0 flex items-center gap-1">
                  <Clock className="w-3 h-3" /> {formatDate(u.createdAt)}
                </span>
              </div>

              {/* Info Grid */}
              <div
                className="review-facts"
                style={{ background: "rgba(255,255,255,0.02)", border: "1px solid var(--line)" }}
              >
                <div>
                  <p className="text-[11px] font-bold text-text-disabled uppercase tracking-[0.5px] mb-1">
                    {u.staffId ? "Staff ID" : "Matric number"}
                  </p>
                  <p className="text-[13px] font-semibold text-text-primary font-mono">
                    {u.staffId ? "Lecturer · " + u.staffId : u.matricNumber}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-bold text-text-disabled uppercase tracking-[0.5px] mb-1">
                    Faculty
                  </p>
                  <p className="text-[13px] font-semibold text-text-primary">{u.faculty}</p>
                </div>
                <div>
                  <p className="text-[11px] font-bold text-text-disabled uppercase tracking-[0.5px] mb-1">
                    Entry session
                  </p>
                  <p className="text-[13px] font-semibold text-text-primary">{u.yearOfEntry}</p>
                </div>
              </div>

              {/* Actions */}
              <div className="review-controls" style={{ borderTop: "1px solid var(--line)" }}>
                {u.admissionLetterUrl && (
                  <button
                    onClick={() => setDocumentModal(u)}
                    className="h-[34px] px-3.5 rounded-lg text-[13px] font-medium flex items-center gap-2 transition-all bg-white/[0.05] border border-[var(--line)] text-text-muted hover:bg-white/[0.09] hover:text-text-primary"
                  >
                    <FileText className="w-3.5 h-3.5" /> Review file
                  </button>
                )}
                <div className="flex-1" />
                <button
                  onClick={() => {
                    setRejectModal(u);
                    setRejectReason("");
                    setCustomReason("");
                  }}
                  disabled={processing === u.uid}
                  className="flex-1 max-w-[180px] h-10 rounded-[10px] text-[14px] font-bold flex items-center justify-center gap-2 transition-all bg-error/[0.08] border border-error/25 text-error hover:bg-error/[0.16] disabled:opacity-50"
                >
                  <X className="w-4 h-4" /> Reject
                </button>
                <button
                  onClick={() => setApprove(u)}
                  disabled={processing === u.uid}
                  className="flex-1 max-w-[180px] h-10 rounded-[10px] text-[14px] font-bold flex items-center justify-center gap-2 transition-all bg-success/[0.12] border border-success/30 text-success hover:bg-success/[0.22] hover:-translate-y-[1px] hover:shadow-[0_6px_18px_rgba(16,185,129,0.2)] disabled:opacity-50"
                >
                  {processing === u.uid ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <>
                      <Check className="w-4 h-4" /> Approve
                    </>
                  )}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {cursor && (
        <button className="ws-btn soft mx-auto mt-5" disabled={more} onClick={loadNext}>
          {more ? "Loading…" : "Load more applications"}
        </button>
      )}
      {bulk && (
        <Sheet
          label="Review selected applications"
          compact
          close={() => {
            if (!processing) setBulk(false);
          }}
        >
          <p>Confirm that you reviewed these {selected.size} applications.</p>
          <ul className="my-4">
            {pending
              .filter((u) => selected.has(u.uid))
              .map((u) => (
                <li key={u.uid}>
                  {u.displayName} · {u.staffId ? "Lecturer" : "Student"}
                </li>
              ))}
          </ul>
          <div className="flex gap-3 flex-wrap">
            <button className="ws-btn soft" disabled={!!processing} onClick={() => setBulk(false)}>
              Cancel
            </button>
            <button className="ws-btn" disabled={!!processing} onClick={handleBulkApprove}>
              {processing ? "Approving…" : "Confirm approvals"}
            </button>
          </div>
        </Sheet>
      )}
      {approve && (
        <Sheet
          label="Approve application?"
          compact
          close={() => {
            if (!processing) setApprove(null);
          }}
        >
          <div className="space-y-5">
            <p>
              Give <strong>{approve.displayName}</strong> {approve.staffId ? "lecturer" : "student"} access to
              AcadeSphere? Check the submitted details before you confirm.
            </p>
            <div className="flex gap-3 flex-wrap">
              <button className="ws-btn soft" disabled={!!processing} onClick={() => setApprove(null)}>
                Cancel
              </button>
              <button
                className="ws-btn"
                disabled={!!processing}
                onClick={async () => {
                  await handleApprove(approve);
                  setApprove(null);
                }}
              >
                {processing ? "Approving…" : "Confirm approval"}
              </button>
            </div>
          </div>
        </Sheet>
      )}
      {rejectModal && (
        <Sheet label="Reject application" close={() => setRejectModal(null)} compact>
          {/* User Preview */}
          <div
            className="flex items-center gap-3 p-3 rounded-xl mb-5"
            style={{ background: "rgba(239,68,68,0.06)", border: "1px solid rgba(239,68,68,0.15)" }}
          >
            <img
              src={
                rejectModal.profilePicture ||
                `https://api.dicebear.com/7.x/avataaars/svg?seed=${rejectModal.username}`
              }
              alt={rejectModal.displayName}
              className="w-10 h-10 rounded-full object-cover"
            />
            <div>
              <p className="text-[14px] font-semibold text-text-primary">{rejectModal.displayName}</p>
              <p className="text-[12px] text-text-muted">
                {rejectModal.staffId || rejectModal.matricNumber} · {rejectModal.department}
              </p>
            </div>
          </div>

          {/* Reason Select */}
          <label className="block text-[13px] font-medium text-text-secondary mb-1.5">Rejection Reason</label>
          <select
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            className="w-full h-11 px-3.5 mb-3 rounded-[10px] bg-white/[0.04] border border-[var(--line)] text-[14px] text-text-primary focus:border-error/50 outline-hidden transition-all"
          >
            <option value="">Select a reason...</option>
            {REJECTION_REASONS.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
            <option value="custom">Custom reason...</option>
          </select>

          {rejectReason === "custom" && (
            <textarea
              value={customReason}
              onChange={(e) => setCustomReason(e.target.value)}
              placeholder="Enter custom rejection reason..."
              className="w-full h-20 px-3.5 py-2.5 mb-4 rounded-[10px] bg-white/[0.04] border border-[var(--line)] text-[14px] text-text-primary resize-none focus:border-error/50 outline-hidden transition-all"
            />
          )}

          <div className="flex gap-3 mt-4">
            <button
              onClick={() => setRejectModal(null)}
              className="flex-1 h-11 rounded-[10px] text-[14px] font-semibold text-text-muted bg-white/[0.04] border border-[var(--line)] hover:bg-white/[0.08] transition-all"
            >
              Cancel
            </button>
            <button
              onClick={handleReject}
              disabled={
                processing === rejectModal.uid ||
                !rejectReason ||
                (rejectReason === "custom" && !customReason)
              }
              className="flex-1 h-11 rounded-[10px] text-[14px] font-bold text-error transition-all disabled:opacity-40 disabled:cursor-not-allowed bg-error/15 border border-error/35 hover:bg-error/25"
            >
              {processing === rejectModal.uid ? (
                <Loader2 className="w-4 h-4 animate-spin mx-auto" />
              ) : (
                "Confirm Rejection"
              )}
            </button>
          </div>
        </Sheet>
      )}

      {/* Document Viewer Modal */}
      {documentModal && (
        <Sheet label="Verification document" close={() => setDocumentModal(null)}>
          <div className="review-file">
            <strong>{documentModal.displayName}</strong>
            <p className="text-sm text-text-muted">
              {documentModal.staffId || documentModal.matricNumber} · {documentModal.department}
            </p>
            <div className="flex-1 bg-black/40 overflow-hidden relative flex items-center justify-center p-4">
              {!reviewUrl ? (
                <p role="status">
                  {reviewUrl === "" ? "This document is unavailable." : "Loading document…"}
                </p>
              ) : documentModal.admissionLetterUrl.includes(".pdf") ? (
                <iframe
                  src={reviewUrl}
                  className="w-full h-full rounded-xl bg-white"
                  title="Admission Letter PDF Viewer"
                />
              ) : (
                <img
                  src={reviewUrl}
                  alt="Admission Letter"
                  className="max-w-full max-h-full object-contain rounded-xl shadow-2xl"
                />
              )}
            </div>

            <div className="flex gap-3 flex-wrap justify-end">
              <a
                href={reviewUrl || undefined}
                aria-disabled={!reviewUrl}
                target="_blank"
                rel="noreferrer"
                className="h-10 px-4 rounded-[10px] text-[13px] font-medium flex items-center gap-2 transition-all bg-white/[0.05] border border-[var(--line)] text-text-primary hover:bg-white/[0.09]"
              >
                <Eye className="w-4 h-4" /> Open Original
              </a>
              <button
                onClick={() => {
                  setRejectModal(documentModal);
                  setDocumentModal(null);
                  setRejectReason("");
                  setCustomReason("");
                }}
                className="h-10 px-5 rounded-[10px] text-[14px] font-bold text-error transition-all bg-error/10 hover:bg-error/20"
              >
                Reject
              </button>
              <button
                onClick={() => {
                  handleApprove(documentModal);
                  setDocumentModal(null);
                }}
                className="h-10 px-6 rounded-[10px] text-[14px] font-bold transition-all bg-success/20 text-success hover:bg-success/30"
              >
                Approve
              </button>
            </div>
          </div>
        </Sheet>
      )}
    </div>
  );
}

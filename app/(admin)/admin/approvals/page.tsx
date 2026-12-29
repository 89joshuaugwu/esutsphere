"use client";
import { useReviewFile } from "@/hooks/useReviewFile";
import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { getAllPendingUsers, approveUser, rejectUser } from "@/lib/admin";
import type { User } from "@/types";
import {
  Check, X, Eye, FileText, Clock, Loader2, Search,
  ChevronDown, Users, AlertTriangle,
} from "lucide-react";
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

  useEffect(() => {
    void getAllPendingUsers().then(res=>{setPending(res.users);setLoading(false);});
  }, []);

  const filtered = searchQuery
    ? pending.filter(u =>
        u.displayName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        u.matricNumber?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        u.department?.toLowerCase().includes(searchQuery.toLowerCase())
      )
    : pending;

  const handleApprove = async (u: User) => {
    if (!admin) return;
    setProcessing(u.uid);
    try {
      await approveUser(u.uid, admin.uid, admin.displayName, admin.role as 'super_admin');
      toast.success(`${u.displayName} approved successfully!`);
      setPending(prev => prev.filter(p => p.uid !== u.uid));
    } catch (e) {
      toast.error("Failed to approve user");
    } finally {
      setProcessing(null);
    }
  };

  const handleReject = async () => {
    if (!rejectModal || !admin) return;
    const reason = rejectReason === "custom" ? customReason : rejectReason;
    if (!reason) { toast.error("Please select a rejection reason"); return; }
    setProcessing(rejectModal.uid);
    try {
      await rejectUser(rejectModal.uid, reason, admin.uid, admin.displayName, admin.role as 'super_admin');
      toast.success(`${rejectModal.displayName} rejected`);
      setPending(prev => prev.filter(p => p.uid !== rejectModal.uid));
      setRejectModal(null);
      setRejectReason("");
      setCustomReason("");
    } catch (e) {
      toast.error("Failed to reject user");
    } finally {
      setProcessing(null);
    }
  };

  const handleBulkApprove = async () => {
    if (!admin || selected.size === 0) return;
    const toApprove = pending.filter(u => selected.has(u.uid));
    const approved = new Set<string>();
    for (const u of toApprove) {
      try {
        await approveUser(u.uid, admin.uid, admin.displayName, admin.role as 'super_admin');
        approved.add(u.uid);
      } catch { /* Retain failed applications for retry. */ }
    }
    if (approved.size) toast.success(`${approved.size} users approved`);
    if (approved.size !== toApprove.length) toast.error("Some applications could not be approved.");
    setPending(prev => prev.filter(p => !approved.has(p.uid)));
    setSelected(new Set());
  };

  const toggleSelect = (uid: string) => {
    const s = new Set(selected);
    s.has(uid) ? s.delete(uid) : s.add(uid);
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

  if (loading) {
    return (
      <div className="flex items-center justify-center py-32">
        <Loader2 className="w-8 h-8 text-brand animate-spin" />
      </div>
    );
  }

  return (
    <div style={{ animation: "card-enter 0.4s both" }}>
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-7 pb-5" style={{ borderBottom: "1px solid rgba(255,255,255,0.07)" }}>
        <div>
          <p className="text-[13px] text-text-disabled flex items-center gap-2 mb-2">
            Admin <span className="text-[12px]">›</span> <span className="text-text-primary">Approvals</span>
          </p>
          <h1 className="font-display text-[clamp(24px,2.5vw,32px)] text-text-primary leading-tight mb-1.5">
            Pending Approvals
          </h1>
          <p className="text-[14px] text-text-muted">{pending.length} student{pending.length !== 1 ? "s" : ""} awaiting verification</p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-3 flex-wrap mb-5">
        <div className="relative flex-1 min-w-[200px] max-w-[360px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-disabled" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by name, matric, department..."
            className="w-full h-[38px] pl-9 pr-3 rounded-[9px] bg-white/[0.05] border border-white/10 text-[13px] text-text-primary placeholder:text-text-disabled focus:border-brand/50 outline-hidden transition-all"
          />
        </div>
        {selected.size > 0 && (
          <div className="flex gap-2 ml-auto">
            <button
              onClick={handleBulkApprove}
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
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <div className="w-20 h-20 rounded-[20px] bg-white/[0.04] border border-white/[0.08] flex items-center justify-center text-4xl mb-5">
            ✅
          </div>
          <h2 className="text-[18px] font-semibold text-text-primary mb-2">All caught up!</h2>
          <p className="text-[14px] text-text-disabled max-w-[300px]">No pending approvals right now. New registrations will appear here.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((u, i) => (
            <div
              key={u.uid}
              className={`rounded-2xl p-5 transition-all ${selected.has(u.uid) ? "border-brand/[0.35] bg-brand/[0.04]" : "hover:border-white/[0.12]"}`}
              style={{
                background: "rgba(15,15,26,0.8)",
                border: `1px solid ${selected.has(u.uid) ? "rgba(91,82,242,0.35)" : "rgba(255,255,255,0.08)"}`,
                animation: `card-enter 0.35s ${i * 40}ms both`,
              }}
            >
              {/* Header Row */}
              <div className="flex items-start gap-3.5 mb-4">
                <input
                  type="checkbox"
                  checked={selected.has(u.uid)}
                  onChange={() => toggleSelect(u.uid)}
                  className="w-4 h-4 rounded accent-brand mt-1 cursor-pointer shrink-0"
                />
                <img
                  src={u.profilePicture || `https://api.dicebear.com/7.x/avataaars/svg?seed=${u.username || u.uid}`}
                  alt={u.displayName}
                  className="w-12 h-12 rounded-full object-cover border-2 border-white/10 shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <p className="text-[15px] font-bold text-text-primary mb-0.5">{u.displayName}</p>
                  <p className="text-[13px] text-text-muted mb-1.5">@{u.username}</p>
                  <div className="flex gap-1.5 flex-wrap">
                    <span className="text-[11px] font-semibold px-2 py-[3px] rounded-full bg-cyan/10 text-cyan border border-cyan/20">
                      {u.department}
                    </span>
                    <span className="text-[11px] font-semibold px-2 py-[3px] rounded-full bg-brand/10 text-brand-light border border-brand/20">
                      {u.currentLevel}
                    </span>
                  </div>
                </div>
                <span className="text-[11px] font-medium px-2 py-[3px] rounded-full bg-white/[0.04] text-text-disabled border border-white/[0.08] shrink-0 flex items-center gap-1">
                  <Clock className="w-3 h-3" /> {formatDate(u.createdAt)}
                </span>
              </div>

              {/* Info Grid */}
              <div
                className="grid grid-cols-3 gap-3 p-3.5 rounded-xl mb-4"
                style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.06)" }}
              >
                <div>
                  <p className="text-[10px] font-bold text-text-disabled uppercase tracking-[0.5px] mb-1">Matric No.</p>
                  <p className="text-[13px] font-semibold text-text-primary font-mono">{u.staffId ? 'Lecturer · '+u.staffId : u.matricNumber}</p>
                </div>
                <div>
                  <p className="text-[10px] font-bold text-text-disabled uppercase tracking-[0.5px] mb-1">Faculty</p>
                  <p className="text-[13px] font-semibold text-text-primary">{u.faculty}</p>
                </div>
                <div>
                  <p className="text-[10px] font-bold text-text-disabled uppercase tracking-[0.5px] mb-1">Year of Entry</p>
                  <p className="text-[13px] font-semibold text-text-primary">{u.yearOfEntry}</p>
                </div>
              </div>

              {/* Actions */}
              <div className="flex items-center gap-2.5 pt-3.5" style={{ borderTop: "1px solid rgba(255,255,255,0.05)" }}>
                {u.admissionLetterUrl && (
                  <button
                    onClick={() => setDocumentModal(u)}
                    className="h-[34px] px-3.5 rounded-lg text-[13px] font-medium flex items-center gap-2 transition-all bg-white/[0.05] border border-white/10 text-text-muted hover:bg-white/[0.09] hover:text-text-primary"
                  >
                    <FileText className="w-3.5 h-3.5" /> View Document
                  </button>
                )}
                <div className="flex-1" />
                <button
                  onClick={() => { setRejectModal(u); setRejectReason(""); setCustomReason(""); }}
                  disabled={processing === u.uid}
                  className="flex-1 max-w-[180px] h-10 rounded-[10px] text-[14px] font-bold flex items-center justify-center gap-2 transition-all bg-error/[0.08] border border-error/25 text-error hover:bg-error/[0.16] disabled:opacity-50"
                >
                  <X className="w-4 h-4" /> Reject
                </button>
                <button
                  onClick={() => handleApprove(u)}
                  disabled={processing === u.uid}
                  className="flex-1 max-w-[180px] h-10 rounded-[10px] text-[14px] font-bold flex items-center justify-center gap-2 transition-all bg-success/[0.12] border border-success/30 text-success hover:bg-success/[0.22] hover:-translate-y-[1px] hover:shadow-[0_6px_18px_rgba(16,185,129,0.2)] disabled:opacity-50"
                >
                  {processing === u.uid ? <Loader2 className="w-4 h-4 animate-spin" /> : <><Check className="w-4 h-4" /> Approve</>}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Rejection Modal */}
      {rejectModal && (
        <div
          className="fixed inset-0 z-[200] flex items-center justify-center p-4"
          style={{ background: "rgba(8,8,16,0.85)", backdropFilter: "blur(8px)" }}
          onClick={() => setRejectModal(null)}
        >
          <div
            className="w-full max-w-[440px] p-8 rounded-[20px]"
            style={{
              background: "#1E1E35",
              border: "1px solid rgba(255,255,255,0.12)",
              boxShadow: "0 24px 80px rgba(0,0,0,0.6)",
              animation: "card-enter 0.25s cubic-bezier(0.34,1.56,0.64,1) both",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-[18px] font-bold text-text-primary mb-4">Reject Application</h2>

            {/* User Preview */}
            <div
              className="flex items-center gap-3 p-3 rounded-xl mb-5"
              style={{ background: "rgba(239,68,68,0.06)", border: "1px solid rgba(239,68,68,0.15)" }}
            >
              <img
                src={rejectModal.profilePicture || `https://api.dicebear.com/7.x/avataaars/svg?seed=${rejectModal.username}`}
                alt={rejectModal.displayName}
                className="w-10 h-10 rounded-full object-cover"
              />
              <div>
                <p className="text-[14px] font-semibold text-text-primary">{rejectModal.displayName}</p>
                <p className="text-[12px] text-text-muted">{rejectModal.staffId || rejectModal.matricNumber} · {rejectModal.department}</p>
              </div>
            </div>

            {/* Reason Select */}
            <label className="block text-[13px] font-medium text-text-secondary mb-1.5">Rejection Reason</label>
            <select
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              className="w-full h-11 px-3.5 mb-3 rounded-[10px] bg-white/[0.04] border border-white/10 text-[14px] text-text-primary focus:border-error/50 outline-hidden transition-all"
            >
              <option value="">Select a reason...</option>
              {REJECTION_REASONS.map(r => <option key={r} value={r}>{r}</option>)}
              <option value="custom">Custom reason...</option>
            </select>

            {rejectReason === "custom" && (
              <textarea
                value={customReason}
                onChange={(e) => setCustomReason(e.target.value)}
                placeholder="Enter custom rejection reason..."
                className="w-full h-20 px-3.5 py-2.5 mb-4 rounded-[10px] bg-white/[0.04] border border-white/10 text-[14px] text-text-primary resize-none focus:border-error/50 outline-hidden transition-all"
              />
            )}

            <div className="flex gap-3 mt-4">
              <button
                onClick={() => setRejectModal(null)}
                className="flex-1 h-11 rounded-[10px] text-[14px] font-semibold text-text-muted bg-white/[0.04] border border-white/[0.08] hover:bg-white/[0.08] transition-all"
              >
                Cancel
              </button>
              <button
                onClick={handleReject}
                disabled={processing === rejectModal.uid || (!rejectReason || (rejectReason === "custom" && !customReason))}
                className="flex-1 h-11 rounded-[10px] text-[14px] font-bold text-error transition-all disabled:opacity-40 disabled:cursor-not-allowed bg-error/15 border border-error/35 hover:bg-error/25"
              >
                {processing === rejectModal.uid ? <Loader2 className="w-4 h-4 animate-spin mx-auto" /> : "Confirm Rejection"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Document Viewer Modal */}
      {documentModal && (
        <div
          className="fixed inset-0 z-[200] flex items-center justify-center p-4"
          style={{ background: "rgba(8,8,16,0.9)", backdropFilter: "blur(8px)" }}
          onClick={() => setDocumentModal(null)}
        >
          <div
            className="w-full max-w-[800px] h-[80vh] flex flex-col rounded-[20px] overflow-hidden relative"
            style={{
              background: "#1E1E35",
              border: "1px solid rgba(255,255,255,0.12)",
              boxShadow: "0 24px 80px rgba(0,0,0,0.6)",
              animation: "card-enter 0.25s cubic-bezier(0.34,1.56,0.64,1) both",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-white/10 bg-white/[0.02]">
              <div>
                <h3 className="text-[16px] font-bold text-text-primary">{documentModal.displayName}’s verification document</h3>
                <p className="text-[12px] text-text-muted">{documentModal.staffId || documentModal.matricNumber} · {documentModal.department}</p>
              </div>
              <button
                onClick={() => setDocumentModal(null)}
                className="w-8 h-8 flex items-center justify-center rounded-lg bg-white/[0.05] hover:bg-white/10 transition-colors"
              >
                <X className="w-5 h-5 text-text-primary" />
              </button>
            </div>
            
            <div className="flex-1 bg-black/40 overflow-hidden relative flex items-center justify-center p-4">
              {!reviewUrl ? <p role="status">{reviewUrl === "" ? "This document is unavailable." : "Loading document…"}</p> : documentModal.admissionLetterUrl.includes('.pdf') ? (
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

            <div className="px-6 py-4 border-t border-white/10 bg-white/[0.02] flex justify-end gap-3">
               <a
                  href={reviewUrl || undefined} aria-disabled={!reviewUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="h-10 px-4 rounded-[10px] text-[13px] font-medium flex items-center gap-2 transition-all bg-white/[0.05] border border-white/10 text-text-primary hover:bg-white/[0.09]"
                >
                  <Eye className="w-4 h-4" /> Open Original
                </a>
               <button
                  onClick={() => { setRejectModal(documentModal); setDocumentModal(null); setRejectReason(""); setCustomReason(""); }}
                  className="h-10 px-5 rounded-[10px] text-[14px] font-bold text-error transition-all bg-error/10 hover:bg-error/20"
                >
                  Reject
                </button>
                <button
                  onClick={() => { handleApprove(documentModal); setDocumentModal(null); }}
                  className="h-10 px-6 rounded-[10px] text-[14px] font-bold transition-all bg-success/20 text-success hover:bg-success/30"
                >
                  Approve
                </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

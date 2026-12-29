"use client";
import { SectionHead, Person, Sheet } from "@/components/ui/Workspace";
import { LoadIssue } from "@/components/admin/Overview";
import { useReviewFile } from "@/hooks/useReviewFile";
import { useState, useEffect, useCallback, useRef } from "react";
import { useAuth } from "@/hooks/useAuth";
import { getAdminUsers, assignClassAdmin, suspendUser } from "@/lib/admin";
import { DEPARTMENTS } from "@/constants/departments";
import type { User } from "@/types";
import { Search, Users, Eye, Ban, Loader2, Crown, FileText } from "lucide-react";
import Link from "next/link";
import toast from "react-hot-toast";

const LEVELS = ["100L", "200L", "300L", "400L", "500L", "600L", "PG"];
const ROLES = [
  { value: "", label: "All Roles" },
  { value: "student", label: "Student" },
  { value: "super_admin", label: "Super Admin" },
  { value: "lecturer", label: "Lecturer" },
  { value: "class_admin", label: "Class Admin" },
  { value: "pending", label: "Pending" },
];
const STATUSES = [
  { value: "", label: "All Status" },
  { value: "approved", label: "Approved" },
  { value: "pending", label: "Pending" },
  { value: "rejected", label: "Rejected" },
];

const ROLE_STYLES: Record<string, string> = {
  student: "bg-brand/[0.12] text-brand-light border border-brand/25",
  lecturer: "bg-cyan/[0.12] text-cyan border border-cyan/25",
  class_admin: "bg-warning/[0.12] text-warning border border-warning/25",
  super_admin: "bg-pink-500/[0.12] text-[color:var(--bad)] border border-pink-500/25",
  pending: "bg-white/[0.06] text-text-muted border border-[var(--line)]",
};

const STATUS_STYLES: Record<string, string> = {
  approved: "text-success bg-success/10 border border-success/20",
  pending: "text-warning bg-warning/10 border border-warning/20",
  rejected: "text-error bg-error/10 border border-error/20",
};

export default function UsersPage() {
  const { user: admin } = useAuth();
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [deptFilter, setDeptFilter] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [assignModal, setAssignModal] = useState<User | null>(null);
  const [assignDept, setAssignDept] = useState("");
  const [assignLevel, setAssignLevel] = useState("");
  const [assigning, setAssigning] = useState(false);
  const [documentModal, setDocumentModal] = useState<User | null>(null);
  const reviewUrl = useReviewFile(documentModal);

  const [cursor, setCursor] = useState<Awaited<ReturnType<typeof getAdminUsers>>["lastDoc"]>(null);
  const [failed, setFailed] = useState(false);
  const [adding, setAdding] = useState(false);
  const [onlySelected, setOnlySelected] = useState(false);
  const request = useRef(0);
  const cancelRequest = useCallback(() => {
    request.current += 1;
  }, []);
  const loadUsers = useCallback(
    async (after?: NonNullable<Awaited<ReturnType<typeof getAdminUsers>>["lastDoc"]>) => {
      const current = ++request.current;
      if (after) setAdding(true);
      else {
        setLoading(true);
        setCursor(null);
        setSelected(new Set());
        setOnlySelected(false);
      }
      setFailed(false);
      try {
        const res = await getAdminUsers({
          role: roleFilter || undefined,
          status: statusFilter || undefined,
          dept: deptFilter || undefined,
          lastDoc: after,
        });
        if (request.current !== current) return;
        setUsers((old) =>
          after ? [...old, ...res.users.filter((u) => !old.some((other) => other.uid === u.uid))] : res.users,
        );
        setCursor(res.users.length === 25 ? res.lastDoc : null);
      } catch {
        if (request.current === current) {
          if (after) toast.error("Couldn’t load more members. Try again.");
          else {
            setUsers([]);
            setFailed(true);
          }
        }
      } finally {
        if (request.current === current) {
          setAdding(false);
          setLoading(false);
        }
      }
    },
    [roleFilter, statusFilter, deptFilter],
  );
  useEffect(() => {
    const timer = setTimeout(() => void loadUsers(), 0);
    return () => {
      clearTimeout(timer);
      cancelRequest();
    };
  }, [loadUsers, cancelRequest]);

  const showSelected = onlySelected && selected.size > 0;
  const matches = showSelected ? users.filter((u) => selected.has(u.uid)) : users;
  const filtered = search
    ? matches.filter(
        (u) =>
          u.displayName?.toLowerCase().includes(search.toLowerCase()) ||
          u.username?.toLowerCase().includes(search.toLowerCase()) ||
          u.email?.toLowerCase().includes(search.toLowerCase()) ||
          u.matricNumber?.toLowerCase().includes(search.toLowerCase()),
      )
    : matches;

  const toggleSelect = (uid: string) => {
    const s = new Set(selected);
    if (s.has(uid)) s.delete(uid);
    else s.add(uid);
    if (!s.size) setOnlySelected(false);
    setSelected(s);
  };

  const toggleAll = () => {
    if (filtered.every((u) => selected.has(u.uid))) {
      setSelected(new Set());
      setOnlySelected(false);
    } else setSelected(new Set(filtered.map((u) => u.uid)));
  };

  const handleAssignClassAdmin = async () => {
    if (!assignModal || !assignDept || !assignLevel || !admin) return;
    setAssigning(true);
    try {
      await assignClassAdmin(assignModal.uid, assignDept, assignLevel, admin.uid, admin.displayName);
      toast.success(`${assignModal.displayName} is now Class Admin for ${assignDept} · ${assignLevel}`);
      setAssignModal(null);
      loadUsers();
    } catch {
      toast.error("Failed to assign class admin");
    } finally {
      setAssigning(false);
    }
  };

  const [suspend, setSuspend] = useState<User | null>(null);
  const handleSuspend = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const u = suspend;
    const reason = String(new FormData(e.currentTarget).get("reason") || "").trim();
    if (!admin || !u || !reason) return;
    try {
      await suspendUser(u.uid, reason, admin.uid, admin.displayName);
      setSuspend(null);
      toast.success(`${u.displayName} has been suspended`);
      loadUsers();
    } catch {
      toast.error("Failed to suspend user");
    }
  };

  const formatDate = (ts: { seconds?: number }) => {
    if (!ts?.seconds) return "—";
    return new Date(ts.seconds * 1000).toLocaleDateString("en-NG", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  };

  return (
    <div style={{ animation: "card-enter 0.4s both" }}>
      <SectionHead
        title="Member directory"
        description={`${filtered.length} ${filtered.length === 1 ? "result" : "results"} · Review profiles, roles and verification status.`}
      >
        <Link className="ws-btn soft" href="/admin/approvals">
          View applications
        </Link>
      </SectionHead>
      {/* Filters */}
      <div
        className="member-filters ws-box"
        style={{ background: "var(--surface)", border: "1px solid var(--line)", borderRadius: "12px" }}
      >
        <div className="relative flex-1 min-w-[200px] max-w-[320px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-disabled" />
          <input
            type="search"
            aria-label="Search loaded members by name, username, email or matric number"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search loaded members"
            className="w-full h-[38px] pl-9 pr-3 rounded-[9px] bg-white/[0.05] border border-[var(--line)] text-[13px] text-text-primary placeholder:text-text-disabled focus:border-brand/50 focus:ring-[3px] focus:ring-brand/10 outline-hidden transition-all"
          />
        </div>
        {[
          { val: roleFilter, set: setRoleFilter, opts: ROLES },
          { val: statusFilter, set: setStatusFilter, opts: STATUSES },
        ].map((f, i) => (
          <select
            key={i}
            aria-label={i === 0 ? "Filter by role" : "Filter by status"}
            value={f.val}
            onChange={(e) => f.set(e.target.value)}
            className="h-[38px] px-3 pr-8 rounded-[9px] bg-white/[0.05] border border-[var(--line)] text-[13px] text-text-secondary appearance-none cursor-pointer focus:border-brand/50 focus:ring-[3px] focus:ring-brand/10 outline-hidden transition-all"
            style={{
              backgroundImage:
                "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='8' fill='none'%3E%3Cpath d='M1 1l5 5 5-5' stroke='%2394A3B8' stroke-width='1.5' stroke-linecap='round'/%3E%3C/svg%3E\")",
              backgroundRepeat: "no-repeat",
              backgroundPosition: "right 10px center",
            }}
          >
            {f.opts.map((o) => (
              <option key={o.value} value={o.value} className="bg-bg-surface-3">
                {o.label}
              </option>
            ))}
          </select>
        ))}
        <select
          aria-label="Filter by department"
          value={deptFilter}
          onChange={(e) => setDeptFilter(e.target.value)}
          className="h-[38px] px-3 pr-8 rounded-[9px] bg-white/[0.05] border border-[var(--line)] text-[13px] text-text-secondary appearance-none cursor-pointer focus:border-brand/50 outline-hidden transition-all block"
          style={{
            backgroundImage:
              "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='8' fill='none'%3E%3Cpath d='M1 1l5 5 5-5' stroke='%2394A3B8' stroke-width='1.5' stroke-linecap='round'/%3E%3C/svg%3E\")",
            backgroundRepeat: "no-repeat",
            backgroundPosition: "right 10px center",
          }}
        >
          <option value="" className="bg-bg-surface-3">
            All Departments
          </option>
          {DEPARTMENTS.map((d) => (
            <option key={d.name} value={d.name} className="bg-bg-surface-3">
              {d.name}
            </option>
          ))}
        </select>
        {(roleFilter || statusFilter || deptFilter || search) && (
          <button
            className="ws-btn soft"
            onClick={() => {
              setSearch("");
              setDeptFilter("");
              setStatusFilter("");
              setRoleFilter("");
            }}
          >
            Clear filters
          </button>
        )}
      </div>
      {!!selected.size && (
        <div className="member-selection ws-box">
          <strong>{selected.size} selected</strong>
          <button
            aria-pressed={showSelected}
            onClick={() => {
              setOnlySelected(!showSelected);
              setSearch("");
            }}
          >
            {showSelected ? "Show all" : "View selected"}
          </button>
          <button
            onClick={() => {
              setOnlySelected(false);
              setSelected(new Set());
            }}
          >
            Clear
          </button>
        </div>
      )}
      {/* Table */}
      <div className="ws-box overflow-hidden">
        {failed ? (
          <LoadIssue retry={() => void loadUsers()} />
        ) : loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="w-7 h-7 text-brand animate-spin" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <Users className="w-10 h-10 text-text-disabled mb-3" />
            <p className="text-[15px] font-medium text-text-muted">No users found</p>
            <p className="text-[12px] text-text-disabled mt-1">Try adjusting your filters</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="rs-table member-directory w-full border-collapse min-w-[800px]">
              <thead>
                <tr style={{ background: "rgba(255,255,255,0.03)", borderBottom: "1px solid var(--line)" }}>
                  <th className="w-11 text-center p-3 pl-4">
                    <input
                      type="checkbox"
                      aria-label="Select all visible members"
                      checked={filtered.length > 0 && filtered.every((u) => selected.has(u.uid))}
                      onChange={toggleAll}
                      className="w-4 h-4 rounded accent-brand cursor-pointer"
                    />
                  </th>
                  {["User", "Role", "Department", "Status", "Joined", "Actions"].map((h) => (
                    <th
                      key={h}
                      className="p-3 text-left text-xs font-bold text-text-disabled uppercase tracking-[0.7px] whitespace-nowrap"
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map((u) => (
                  <tr
                    key={u.uid}
                    className={`transition-colors hover:bg-white/[0.02] ${selected.has(u.uid) ? "bg-brand/[0.06]" : ""}`}
                    style={{ borderBottom: "1px solid var(--line)" }}
                  >
                    <td data-label="Select" className="p-3 pl-4 text-center">
                      <input
                        type="checkbox"
                        aria-label={"Select " + u.displayName}
                        checked={selected.has(u.uid)}
                        onChange={() => toggleSelect(u.uid)}
                        className="w-4 h-4 rounded accent-brand cursor-pointer"
                      />
                    </td>
                    <td data-label="Member" className="p-3">
                      <div className="flex items-center gap-2.5">
                        <Person name={u.displayName || u.username} src={u.profilePicture} />
                        <div className="min-w-0">
                          <p className="text-[13px] font-semibold text-text-primary truncate">
                            {u.displayName}
                          </p>
                          <p className="text-xs text-text-disabled truncate">
                            @{u.username} · {u.email}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td data-label="Role" className="p-3">
                      <span
                        className={`text-[11px] font-bold uppercase tracking-[0.5px] px-2 py-[3px] rounded-full inline-flex items-center gap-1 ${ROLE_STYLES[u.role] || ROLE_STYLES.pending}`}
                      >
                        {u.role === "class_admin"
                          ? "Class Admin"
                          : u.role === "super_admin"
                            ? "Super Admin"
                            : u.role}
                      </span>
                    </td>
                    <td data-label="Department" className="p-3">
                      <p className="text-[13px] text-text-secondary truncate max-w-[160px]">{u.department}</p>
                      <p className="text-xs text-text-disabled">{u.currentLevel}</p>
                    </td>
                    <td data-label="Status" className="p-3">
                      <span
                        className={`text-[11px] font-bold px-2 py-[3px] rounded-full inline-flex items-center gap-1.5 ${STATUS_STYLES[u.approvalStatus] || STATUS_STYLES.pending}`}
                      >
                        <span className="w-[5px] h-[5px] rounded-full bg-current" />
                        {u.approvalStatus}
                      </span>
                    </td>
                    <td data-label="Joined" className="p-3 text-[13px] text-text-muted whitespace-nowrap">
                      {formatDate(u.createdAt)}
                    </td>
                    <td data-label="Actions" className="p-3">
                      <div className="flex items-center gap-1.5">
                        <Link
                          href={`/profile/${u.username}`}
                          className="h-7 px-2.5 rounded-[7px] text-xs font-semibold flex items-center gap-1 transition-all bg-white/[0.05] border border-[var(--line)] text-text-muted hover:bg-white/10 hover:text-text-primary"
                        >
                          <Eye className="w-3 h-3" /> View
                        </Link>
                        {u.admissionLetterUrl && (
                          <button
                            onClick={() => setDocumentModal(u)}
                            className="h-7 px-2.5 rounded-[7px] text-xs font-semibold flex items-center gap-1 transition-all bg-cyan/[0.08] border border-cyan/20 text-cyan hover:bg-cyan/[0.16]"
                          >
                            <FileText className="w-3.5 h-3.5" /> File
                          </button>
                        )}
                        {u.role === "student" && u.approvalStatus === "approved" && (
                          <button
                            onClick={() => {
                              setAssignModal(u);
                              setAssignDept(u.department);
                              setAssignLevel(u.currentLevel);
                            }}
                            className="h-7 px-2.5 rounded-[7px] text-xs font-semibold flex items-center gap-1 transition-all bg-warning/10 border border-warning/20 text-warning hover:bg-warning/[0.18]"
                          >
                            <Crown className="w-3 h-3" /> Promote
                          </button>
                        )}
                        {u.role !== "super_admin" && u.approvalStatus === "approved" && (
                          <button
                            aria-label={"Suspend " + u.displayName}
                            onClick={() => setSuspend(u)}
                            className="h-7 px-2.5 rounded-[7px] text-xs font-semibold flex items-center gap-1 transition-all bg-error/[0.08] border border-error/20 text-error hover:bg-error/[0.16]"
                          >
                            <Ban className="w-3 h-3" />
                            <span>Suspend</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {cursor && !showSelected && (
        <button disabled={adding} onClick={() => loadUsers(cursor)} className="ws-btn soft mx-auto mt-5">
          {adding ? "Loading…" : "Load more members"}
        </button>
      )}

      {suspend && (
        <Sheet label="Suspend member" compact close={() => setSuspend(null)}>
          <form className="space-y-4" onSubmit={handleSuspend}>
            <p>This will suspend {suspend.displayName}’s access to AcadeSphere.</p>
            <label className="ws-field">
              Reason
              <textarea name="reason" required rows={3} maxLength={500} />
            </label>
            <button className="ws-btn danger">Suspend access</button>
          </form>
        </Sheet>
      )}
      {/* Assign Class Admin Modal */}
      {assignModal && (
        <Sheet label="Assign class administrator" close={() => setAssignModal(null)} compact>
          <p className="text-[13px] text-text-muted mb-5">
            This user will be able to approve students in the assigned department and level.
          </p>

          {/* User Row */}
          <div
            className="flex items-center gap-3 p-3.5 rounded-xl mb-5"
            style={{ background: "rgba(255,255,255,0.03)", border: "1px solid var(--line)" }}
          >
            <img
              src={
                assignModal.profilePicture ||
                `https://api.dicebear.com/7.x/avataaars/svg?seed=${assignModal.username}`
              }
              alt={assignModal.displayName}
              className="w-10 h-10 rounded-full object-cover"
            />
            <div>
              <p className="text-[14px] font-semibold text-text-primary">{assignModal.displayName}</p>
              <p className="text-[12px] text-text-muted">
                @{assignModal.username} · {assignModal.department}
              </p>
            </div>
          </div>

          {/* Dept Select */}
          <label className="block text-[13px] font-medium text-text-secondary mb-1.5">Department</label>
          <select
            aria-label="Assigned department"
            value={assignDept}
            onChange={(e) => setAssignDept(e.target.value)}
            className="w-full h-11 px-3.5 mb-4 rounded-[10px] bg-white/[0.04] border border-[var(--line)] text-[14px] text-text-primary focus:border-brand/50 outline-hidden transition-all"
          >
            <option value="">Select department</option>
            {DEPARTMENTS.map((d) => (
              <option key={d.name} value={d.name}>
                {d.name}
              </option>
            ))}
          </select>

          {/* Level Select */}
          <label className="block text-[13px] font-medium text-text-secondary mb-1.5">Level</label>
          <select
            aria-label="Assigned level"
            value={assignLevel}
            onChange={(e) => setAssignLevel(e.target.value)}
            className="w-full h-11 px-3.5 mb-6 rounded-[10px] bg-white/[0.04] border border-[var(--line)] text-[14px] text-text-primary focus:border-brand/50 outline-hidden transition-all"
          >
            <option value="">Select level</option>
            {LEVELS.map((l) => (
              <option key={l} value={l}>
                {l}
              </option>
            ))}
          </select>

          <div className="flex gap-3">
            <button
              onClick={() => setAssignModal(null)}
              className="flex-1 h-11 rounded-[10px] text-[14px] font-semibold text-text-muted bg-white/[0.04] border border-[var(--line)] hover:bg-white/[0.08] transition-all"
            >
              Cancel
            </button>
            <button
              onClick={handleAssignClassAdmin}
              disabled={!assignDept || !assignLevel || assigning}
              className="flex-1 h-11 rounded-[10px] text-[14px] font-bold text-bg-base transition-all disabled:opacity-40 disabled:cursor-not-allowed"
              style={{ background: "linear-gradient(135deg, #F59E0B, #FCD34D)" }}
            >
              {assigning ? <Loader2 className="w-4 h-4 animate-spin mx-auto" /> : "Assign Class Admin"}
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
                onClick={() => setDocumentModal(null)}
                className="h-10 px-6 rounded-[10px] text-[14px] font-semibold text-text-muted bg-white/[0.04] border border-[var(--line)] hover:bg-white/[0.08] transition-all"
              >
                Close
              </button>
            </div>
          </div>
        </Sheet>
      )}
    </div>
  );
}

"use client";
import { SectionHead, Person } from "@/components/ui/Workspace";
import { useState, useEffect } from "react";
import Link from "next/link";
import { useAuth } from "@/hooks/useAuth";
import { getClassAdminPending, getClassMembers } from "@/lib/admin";
import type { User } from "@/types";
import { Users, Clock, CheckCircle, Loader2, ChevronRight, Eye } from "lucide-react";

export default function ClassAdminOverview() {
  const { user } = useAuth();
  const [pending, setPending] = useState<User[]>([]);
  const [members, setMembers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);

  const dept = user?.classAdminDept || "";
  const level = user?.classAdminLevel || "";

  useEffect(() => {
    if (!dept || !level) return;
    async function load() {
      setLoading(true);
      const [p, m] = await Promise.all([getClassAdminPending(dept, level), getClassMembers(dept, level)]);
      setPending(p);
      setMembers(m);
      setLoading(false);
    }
    load();
  }, [dept, level]);

  if (!dept || !level) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <div className="w-20 h-20 rounded-[20px] bg-warning/10 border border-warning/20 flex items-center justify-center text-4xl mb-5">
          ⚠️
        </div>
        <h2 className="text-[18px] font-semibold text-text-primary mb-2">Class Admin Not Configured</h2>
        <p className="text-[14px] text-text-disabled max-w-[320px]">
          Your class admin assignment is incomplete. Contact the super admin.
        </p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-32">
        <Loader2 className="w-8 h-8 text-brand animate-spin" />
      </div>
    );
  }

  return (
    <div style={{ animation: "card-enter 0.4s both" }}>
      <SectionHead title="Class overview" description={dept + " · " + level}>
        <Link className="ws-btn" href="/class-admin/approvals">
          Review applications
        </Link>
      </SectionHead>
      <div className="metrics roster">
        <Link className="ws-box" href="/class-admin/class">
          <Users />
          <strong>{members.length}</strong>
          <span>Class members</span>
        </Link>
        <Link className="ws-box" href="/class-admin/approvals">
          <Clock />
          <strong>{pending.length}</strong>
          <span>Pending reviews</span>
        </Link>
        <div className="ws-box">
          <CheckCircle />
          <strong>
            {
              members.filter((m) => {
                const d = m.createdAt?.toDate?.(),
                  now = new Date();
                return d && d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
              }).length
            }
          </strong>
          <span>Joined this month</span>
        </div>
      </div>
      {/* Two-Column: Recent Pending + Class Info */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Pending Queue Preview */}
        <div className="ws-box overflow-hidden">
          <div
            className="px-5 py-4 flex items-center justify-between"
            style={{ borderBottom: "1px solid var(--line)" }}
          >
            <div className="flex items-center gap-2">
              <span className="text-[14px] font-bold text-text-primary">Pending Approvals</span>
              {pending.length > 0 && (
                <span
                  className="text-xs font-bold px-2 py-0.5 rounded-full"
                  style={{
                    background: "rgba(245,158,11,0.15)",
                    color: "var(--notice)",
                    border: "1px solid rgba(245,158,11,0.25)",
                  }}
                >
                  {pending.length}
                </span>
              )}
            </div>
            <Link
              href="/class-admin/approvals"
              className="text-[12px] font-semibold text-brand hover:text-brand-light transition-colors"
            >
              See All →
            </Link>
          </div>

          {pending.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <div className="w-14 h-14 rounded-2xl bg-white/[0.04] border border-[var(--line)] flex items-center justify-center text-2xl mb-4">
                ✅
              </div>
              <p className="text-[14px] font-medium text-text-muted">No pending approvals</p>
            </div>
          ) : (
            <div>
              {pending.slice(0, 5).map((u) => (
                <div
                  key={u.uid}
                  className="flex items-center gap-3 px-5 py-3 transition-colors hover:bg-white/[0.02]"
                  style={{ borderBottom: "1px solid var(--line)" }}
                >
                  <Person name={u.displayName || u.username} src={u.profilePicture} />
                  <div className="flex-1 min-w-0">
                    <p className="text-[13px] font-semibold text-text-primary truncate">{u.displayName}</p>
                    <p className="text-xs text-text-muted truncate">{u.matricNumber}</p>
                  </div>
                  <Link
                    href="/class-admin/approvals"
                    className="h-7 px-2.5 rounded-[7px] text-[12px] font-medium text-text-muted flex items-center gap-1 transition-all hover:bg-white/[0.06] hover:text-text-primary shrink-0"
                    style={{ border: "1px solid var(--line)" }}
                  >
                    <Eye className="w-3 h-3" /> Review
                  </Link>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Class Overview Card */}
        <div
          className="rounded-[14px] p-5"
          style={{ background: "var(--surface)", border: "1px solid var(--line)" }}
        >
          <h3 className="text-[14px] font-bold text-text-primary mb-4">Class Overview</h3>
          <div className="flex gap-2.5 mb-5">
            <div
              className="flex-1 text-center p-3 rounded-[10px]"
              style={{ background: "rgba(255,255,255,0.03)", border: "1px solid var(--line)" }}
            >
              <span className="text-[18px] font-bold text-text-primary block">
                {dept
                  .split(" ")
                  .map((w) => w[0])
                  .join("")}
              </span>
              <span className="text-xs text-text-disabled">Department</span>
            </div>
            <div
              className="flex-1 text-center p-3 rounded-[10px]"
              style={{ background: "rgba(255,255,255,0.03)", border: "1px solid var(--line)" }}
            >
              <span className="text-[18px] font-bold text-text-primary block">{level}</span>
              <span className="text-xs text-text-disabled">Level</span>
            </div>
            <div
              className="flex-1 text-center p-3 rounded-[10px]"
              style={{ background: "rgba(255,255,255,0.03)", border: "1px solid var(--line)" }}
            >
              <span className="text-[18px] font-bold text-text-primary block">{members.length}</span>
              <span className="text-xs text-text-disabled">Members</span>
            </div>
          </div>

          <Link
            href="/class-admin/class"
            className="flex items-center justify-between p-3 rounded-xl transition-all hover:bg-white/[0.04]"
            style={{ border: "1px solid var(--line)" }}
          >
            <div className="flex items-center gap-2.5">
              <Users className="w-4 h-4 text-text-muted" />
              <span className="text-[13px] font-medium text-text-secondary">View All Class Members</span>
            </div>
            <ChevronRight className="w-4 h-4 text-text-disabled" />
          </Link>
        </div>
      </div>
    </div>
  );
}

"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
import { useAuth } from "@/hooks/useAuth";
import { getClassAdminPending, getClassMembers } from "@/lib/admin";
import { AdminIntro, LoadIssue, OverviewList } from "@/components/admin/Overview";
import { Empty } from "@/components/ui/Workspace";
import type { User } from "@/types";
import { Users, Clock, CalendarDays, Loader2, ShieldAlert } from "lucide-react";

export default function ClassAdminOverview() {
  const { user } = useAuth();
  const dept = user?.classAdminDept || "",
    level = user?.classAdminLevel || "";
  const [data, setData] = useState<{ pending: User[]; members: User[] } | null>(null);
  const [retry, setRetry] = useState(0);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!dept || !level) return;
    let active = true;
    Promise.all([getClassAdminPending(dept, level), getClassMembers(dept, level)])
      .then(([pending, members]) => {
        if (active) setData({ pending, members });
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [dept, level, retry]);
  if (!dept || !level)
    return (
      <Empty
        title="Class assignment needed"
        hint="Ask a campus administrator to assign your department and level."
        icon={ShieldAlert}
      />
    );
  if (failed)
    return (
      <LoadIssue
        retry={() => {
          setFailed(false);
          setRetry((n) => n + 1);
        }}
      />
    );
  if (!data)
    return (
      <div className="flex justify-center py-24">
        <Loader2 className="animate-spin" aria-label="Loading class" />
      </div>
    );
  const { pending, members } = data;
  const newest = [...members].sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
  const now = new Date();
  const joined = members.filter((m) => {
    const d = m.createdAt?.toDate?.();
    return d && d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
  });
  return (
    <div>
      <AdminIntro
        title="Class overview"
        scope={dept + " · " + level}
        action={pending.length ? "Review applications" : "View class list"}
        href={pending.length ? "/class-admin/approvals" : "/class-admin/class"}
      />
      <div className="metrics roster">
        <Link className="ws-box" href="/class-admin/class">
          <Users />
          <strong>{members.length}</strong>
          <span>Members</span>
        </Link>
        <Link className="ws-box" href="/class-admin/approvals">
          <Clock />
          <strong>{pending.length}</strong>
          <span>To review</span>
        </Link>
        <div className="ws-box">
          <CalendarDays />
          <strong>{joined.length}</strong>
          <span>Joined in {now.toLocaleDateString("en-NG", { month: "short" })}</span>
        </div>
      </div>
      <div className="overview-grid">
        <OverviewList people={pending} />
        <OverviewList people={newest} roster />
      </div>
    </div>
  );
}

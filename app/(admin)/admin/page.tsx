"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
import { AdminIntro, LoadIssue, OverviewList } from "@/components/admin/Overview";
import {
  Users,
  Newspaper,
  Clock,
  FileText,
  Flag,
  CheckCheck,
  UserRoundCog,
  History,
  X,
  Loader2,
  Trash2,
} from "lucide-react";
import { getAdminStats, getAllPendingUsers, getRecentAdminLogs } from "@/lib/admin";
import type { User } from "@/types";

const cards = [
  { key: "totalUsers", label: "Members", icon: Users, href: "/admin/users" },
  { key: "totalDocuments", label: "Resources", icon: FileText, href: "/admin/content" },
  { key: "pendingApprovals", label: "Applications", icon: Clock, href: "/admin/approvals" },
  { key: "totalPosts", label: "Articles", icon: Newspaper, href: "/admin/content?tab=posts" },
  { key: "pendingReports", label: "Reports", icon: Flag, href: "/admin/reports" },
] as const;
type Stats = Awaited<ReturnType<typeof getAdminStats>>;
export default function SuperAdminOverview() {
  const [data, setData] = useState<{ stats: Stats; pending: User[]; logs: Record<string, unknown>[] } | null>(
    null,
  );
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let active = true;
    Promise.all([getAdminStats(), getAllPendingUsers(), getRecentAdminLogs(8)])
      .then(([stats, queue, logs]) => {
        if (active) setData({ stats, pending: queue.users, logs });
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [retry]);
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
        <Loader2 className="animate-spin" aria-label="Loading campus" />
      </div>
    );
  const { stats, pending, logs } = data;
  const next = stats.pendingApprovals
    ? ["Review applications", "/admin/approvals"]
    : stats.pendingReports
      ? ["Review reports", "/admin/reports"]
      : ["Manage members", "/admin/users"];
  return (
    <div>
      <AdminIntro
        campus
        title="Campus overview"
        scope="AcadeSphere administration"
        href={next[1]}
        action={next[0]}
      />
      <div className="metrics">
        {cards.map((card) => (
          <Link className="ws-box" key={card.key} href={card.href}>
            <card.icon />
            <strong>{stats[card.key].toLocaleString("en-NG")}</strong>
            <span>{card.label}</span>
          </Link>
        ))}
      </div>
      <div className="overview-grid">
        <OverviewList people={pending} campus />
        <section className="ws-box overview-list">
          <header>
            <h2>Recent activity</h2>
            <History size={19} />
          </header>
          {!logs.length && (
            <div className="quiet-state">
              <History size={22} />
              <div>
                <strong>No recent activity</strong>
                <p>New admin actions will appear here.</p>
              </div>
            </div>
          )}
          {logs.map((log, i) => {
            const action = String(log.action || "updated records");
            const Icon = action.includes("approve")
              ? CheckCheck
              : action.includes("reject")
                ? X
                : action.includes("remove")
                  ? Trash2
                  : UserRoundCog;
            const time = (log.timestamp as { toDate?: () => Date })?.toDate?.();
            return (
              <div className="overview-row" key={String(log.id || i)}>
                <Icon size={20} />
                <div>
                  <strong>{String(log.adminName || "Administrator")}</strong>
                  <p>{action.replaceAll("_", " ")}</p>
                </div>
                <small>{time?.toLocaleDateString("en-NG", { day: "numeric", month: "short" })}</small>
              </div>
            );
          })}
        </section>
      </div>
    </div>
  );
}

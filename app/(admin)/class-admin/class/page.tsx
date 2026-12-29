"use client";
import { SectionHead, Person } from "@/components/ui/Workspace";
import { useState, useEffect } from "react";
import Link from "next/link";
import { useAuth } from "@/hooks/useAuth";
import { getClassMembers } from "@/lib/admin";
import type { User } from "@/types";
import { Users, Search, Download, Loader2, Sparkles } from "lucide-react";
import toast from "react-hot-toast";

export default function ClassMembersPage() {
  const { user: admin } = useAuth();
  const [members, setMembers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  const dept = admin?.classAdminDept || "";
  const level = admin?.classAdminLevel || "";

  useEffect(() => {
    if (!dept || !level) return;
    async function load() {
      setLoading(true);
      const m = await getClassMembers(dept, level);
      setMembers(m);
      setLoading(false);
    }
    load();
  }, [dept, level]);

  const filtered = search
    ? members.filter(
        (m) =>
          m.displayName?.toLowerCase().includes(search.toLowerCase()) ||
          m.matricNumber?.toLowerCase().includes(search.toLowerCase()) ||
          m.username?.toLowerCase().includes(search.toLowerCase()),
      )
    : members;

  const handleExportCSV = () => {
    const csv = [
      "Name,Username,Matric Number,Level,Points,Joined",
      ...filtered.map((m) => {
        const date = m.createdAt?.seconds ? new Date(m.createdAt.seconds * 1000).toLocaleDateString() : "—";
        return [m.displayName, "@" + m.username, m.matricNumber, m.currentLevel, m.points, date]
          .map((value) => {
            const text = String(value ?? "").replaceAll('"', '""');
            return '"' + (/^[\\s]*[=+@-]/.test(text) ? "'" : "") + text + '"';
          })
          .join(",");
      }),
    ].join("\n");

    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${dept.replace(/\s+/g, "_")}_${level}_members.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Class list exported!");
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
        title="Class list"
        description={`${dept} · ${level} · ${filtered.length} of ${members.length} members`}
      >
        <button onClick={handleExportCSV} disabled={!filtered.length} className="ws-btn">
          <Download size={17} />
          Export CSV
        </button>
      </SectionHead>
      {/* Search */}
      <div className="relative max-w-[360px] mb-5">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-disabled" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by name or matric..."
          className="w-full h-[38px] pl-9 pr-3 rounded-[9px] bg-white/[0.05] border border-[var(--line)] text-[13px] text-text-primary placeholder:text-text-disabled focus:border-brand/50 outline-hidden transition-all"
        />
      </div>

      {/* Table */}
      <div className="ws-box overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="w-7 h-7 text-brand animate-spin" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <Users className="w-10 h-10 text-text-disabled mb-3" />
            <p className="text-[15px] font-medium text-text-muted">
              {search ? "No matching members" : "No members yet"}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="rs-table w-full border-collapse min-w-[700px]">
              <thead>
                <tr style={{ background: "rgba(255,255,255,0.03)", borderBottom: "1px solid var(--line)" }}>
                  <th className="p-3 pl-5 text-left text-xs font-bold text-text-disabled uppercase tracking-[0.7px] w-12">
                    #
                  </th>
                  <th className="p-3 text-left text-xs font-bold text-text-disabled uppercase tracking-[0.7px]">
                    Student
                  </th>
                  <th className="p-3 text-left text-xs font-bold text-text-disabled uppercase tracking-[0.7px]">
                    Matric
                  </th>
                  <th className="p-3 text-left text-xs font-bold text-text-disabled uppercase tracking-[0.7px]">
                    Status
                  </th>
                  <th className="p-3 text-left text-xs font-bold text-text-disabled uppercase tracking-[0.7px]">
                    Joined
                  </th>
                  <th className="p-3 text-left text-xs font-bold text-text-disabled uppercase tracking-[0.7px]">
                    Points
                  </th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((m, i) => (
                  <tr
                    key={m.uid}
                    className="transition-colors hover:bg-white/[0.02]"
                    style={{ borderBottom: "1px solid var(--line)" }}
                  >
                    <td data-label="No." className="p-3 pl-5 text-[13px] text-text-disabled">
                      {i + 1}
                    </td>
                    <td data-label="Student" className="p-3">
                      <div className="flex items-center gap-2.5">
                        <Person name={m.displayName || m.username} src={m.profilePicture} />
                        <div className="min-w-0">
                          <Link
                            href={`/profile/${m.username}`}
                            className="text-[13px] font-semibold text-text-primary truncate hover:text-brand-light transition-colors"
                          >
                            {m.displayName}
                          </Link>
                          <p className="text-xs text-text-disabled truncate">@{m.username}</p>
                        </div>
                      </div>
                    </td>
                    <td data-label="Matric number" className="p-3">
                      <span className="text-[12px] font-mono text-text-muted tracking-[0.3px]">
                        {m.matricNumber}
                      </span>
                    </td>
                    <td data-label="Status" className="p-3">
                      <span className="text-[11px] font-bold px-2 py-[3px] rounded-full inline-flex items-center gap-1.5 text-success bg-success/10 border border-success/20">
                        <span className="w-[5px] h-[5px] rounded-full bg-current" />
                        Approved
                      </span>
                    </td>
                    <td data-label="Joined" className="p-3 text-[13px] text-text-muted whitespace-nowrap">
                      {formatDate(m.createdAt)}
                    </td>
                    <td data-label="Points" className="p-3">
                      <span className="text-[13px] font-semibold text-brand-light flex items-center gap-1">
                        <Sparkles className="w-3 h-3" /> {m.points?.toLocaleString() || "0"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

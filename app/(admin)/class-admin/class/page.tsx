"use client";
import { Empty, SectionHead, Person } from "@/components/ui/Workspace";
import { useState, useEffect } from "react";
import Link from "next/link";
import { useAuth } from "@/hooks/useAuth";
import { getClassMembers } from "@/lib/admin";
import type { User } from "@/types";
import { Users, Search, Download, Loader2, Sparkles } from "lucide-react";
import { LoadIssue } from "@/components/admin/Overview";
import toast from "react-hot-toast";

export default function ClassMembersPage() {
  const { user: admin } = useAuth();
  const [members, setMembers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  const dept = admin?.classAdminDept || "";
  const level = admin?.classAdminLevel || "";

  const [sort, setSort] = useState("name");
  const [retry, setRetry] = useState(0);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!dept || !level) return;
    let active = true;
    getClassMembers(dept, level)
      .then((records) => {
        if (active) {
          setMembers(records);
          setLoading(false);
        }
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [dept, level, retry]);

  const text = search.trim().toLowerCase().replace(/^@/, "");
  const filtered = members
    .filter(
      (person) =>
        !text ||
        [person.displayName, person.matricNumber, person.username].some((value) =>
          value?.toLowerCase().includes(text),
        ),
    )
    .sort((a, b) => {
      if (sort === "date") return (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0);
      if (sort === "points") return (b.points || 0) - (a.points || 0);
      return (a.displayName || a.username).localeCompare(b.displayName || b.username);
    });

  const handleExportCSV = () => {
    const csv = [
      "Name,Username,Matric Number,Level,Points,Joined",
      ...filtered.map((m) => {
        const date = m.createdAt?.seconds ? new Date(m.createdAt.seconds * 1000).toLocaleDateString() : "—";
        return [m.displayName, "@" + m.username, m.matricNumber, m.currentLevel, m.points, date]
          .map((value) => {
            const text = String(value ?? "").replaceAll('"', '""');
            return '"' + (/^\s*[=+@-]/.test(text) ? "'" : "") + text + '"';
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

  if (!dept || !level)
    return (
      <Empty
        icon={Users}
        title="Class assignment needed"
        hint="Ask an administrator to assign your department and level."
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
  return (
    <div>
      <SectionHead title="Class list" description={dept + " · " + level}>
        <button className="ws-btn" disabled={!filtered.length} onClick={handleExportCSV}>
          <Download size={17} /> Export CSV
        </button>
      </SectionHead>
      <div className="roster-tools">
        <label>
          <Search size={18} />
          <input
            aria-label="Find a class member"
            type="search"
            placeholder="Name, username or matric number"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        <select aria-label="Sort class list" value={sort} onChange={(e) => setSort(e.target.value)}>
          <option value="name">Name (A–Z)</option>
          <option value="date">Newest first</option>
          <option value="points">Most points</option>
        </select>
      </div>
      {loading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="animate-spin" aria-label="Loading members" />
        </div>
      ) : (
        <>
          <div className="roster-summary" role="status">
            <Users size={18} /> {filtered.length} of {members.length} members{" "}
            {search && <button onClick={() => setSearch("")}>Clear search</button>}
          </div>
          {!filtered.length ? (
            <Empty
              icon={Users}
              title={search ? "No matching members" : "No class members yet"}
              hint={search ? "Try another name or matric number." : "Approved students will appear here."}
            />
          ) : (
            <ul className="class-roster ws-box">
              {filtered.map((person) => (
                <li key={person.uid}>
                  <Link href={"/profile/" + encodeURIComponent(person.username)}>
                    <Person
                      name={person.displayName || person.username}
                      src={person.profilePicture}
                      size={42}
                    />
                    <span>
                      <strong>{person.displayName || person.username}</strong>
                      <small>@{person.username}</small>
                    </span>
                  </Link>
                  <div>
                    <small>Matric number</small>
                    {person.matricNumber || "—"}
                  </div>
                  <div>
                    <small>Joined</small>
                    {formatDate(person.createdAt)}
                  </div>
                  <div className="roster-points">
                    <Sparkles size={15} /> {(person.points || 0).toLocaleString("en-NG")} pts
                  </div>
                  <span className="roster-status">Approved</span>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}

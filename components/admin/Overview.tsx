import Link from "next/link";
import Image from "next/image";
import { ArrowUpRight, CheckCheck, ChevronRight, TriangleAlert } from "lucide-react";
import type { User } from "@/types";
import { Person } from "@/components/ui/Workspace";

export function AdminIntro({
  title,
  scope,
  href,
  action,
  campus = false,
}: {
  title: string;
  scope: string;
  href: string;
  action: string;
  campus?: boolean;
}) {
  return (
    <header className="admin-intro">
      <div>
        <p>{scope}</p>
        <h1>{title}</h1>
        <Link className="ws-btn" href={href}>
          {action}
          <ArrowUpRight size={18} />
        </Link>
      </div>
      <Image
        src={campus ? "/images/explore.webp" : "/images/library.webp"}
        alt=""
        width={150}
        height={150}
        unoptimized
      />
    </header>
  );
}

export function LoadIssue({ retry }: { retry: () => void }) {
  return (
    <div className="ws-notice" role="alert">
      <TriangleAlert size={22} />
      <div>
        <strong>Couldn’t load these records</strong>
        <p>Check your connection and try again.</p>
      </div>
      <button className="ws-btn soft" onClick={retry}>
        Retry
      </button>
    </div>
  );
}

export function OverviewList({
  people,
  campus = false,
  roster = false,
}: {
  people: User[];
  campus?: boolean;
  roster?: boolean;
}) {
  const list = campus ? "/admin/approvals" : roster ? "/class-admin/class" : "/class-admin/approvals";
  return (
    <section className="ws-box overview-list">
      <header>
        <h2>{roster ? "Recent members" : "Applications"}</h2>
        <Link href={list}>
          {roster ? "Class list" : "View all"} <ChevronRight size={16} />
        </Link>
      </header>
      {!people.length && (
        <div className="quiet-state">
          <CheckCheck size={22} />
          <div>
            <strong>{roster ? "No members yet" : "No applications waiting"}</strong>
            <p>
              {roster
                ? "New members will appear here after approval."
                : "New applications will appear here for review."}
            </p>
          </div>
        </div>
      )}
      {people.slice(0, 5).map((person) => (
        <Link
          className="overview-row"
          key={person.uid}
          href={
            roster ? "/profile/" + encodeURIComponent(person.username) : list + "#application-" + person.uid
          }
        >
          <Person name={person.displayName || person.username} src={person.profilePicture} size={42} />
          <div>
            <strong>{person.displayName || person.username}</strong>
            <p>
              {roster
                ? "@" + person.username
                : campus
                  ? [person.department, person.staffId ? "Lecturer" : person.currentLevel]
                      .filter(Boolean)
                      .join(" · ")
                  : person.matricNumber || "@" + person.username}
            </p>
          </div>
          {roster ? (
            <ChevronRight size={19} />
          ) : (
            <span>
              Review <ChevronRight size={16} />
            </span>
          )}
        </Link>
      ))}
    </section>
  );
}

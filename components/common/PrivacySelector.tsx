"use client";
import { useState } from "react";
import { Eye } from "lucide-react";
import { DEPARTMENTS, LEVELS } from "@/constants/departments";

export type PrivacyType = "public" | "department" | "level" | "custom";

interface PrivacySelectorProps {
  privacy: PrivacyType;
  onChangePrivacy: (p: PrivacyType) => void;
  allowedDepartments: string[];
  onChangeAllowedDepartments: (depts: string[]) => void;
  allowedLevels: string[];
  onChangeAllowedLevels: (levels: string[]) => void;
  userDept?: string;
  userLevel?: string;
}

export default function PrivacySelector({
  privacy,
  onChangePrivacy,
  allowedDepartments,
  onChangeAllowedDepartments,
  allowedLevels,
  onChangeAllowedLevels,
  userDept = "",
  userLevel = "",
}: PrivacySelectorProps) {
  const [term, setTerm] = useState("");
  function select(value: PrivacyType) {
    onChangePrivacy(value);
    onChangeAllowedDepartments(value === "department" ? [userDept] : []);
    onChangeAllowedLevels(value === "level" ? [userLevel] : []);
    setTerm("");
  }
  const toggleDept = (dept: string) => {
    if (allowedDepartments.includes(dept)) {
      onChangeAllowedDepartments(allowedDepartments.filter((d) => d !== dept));
    } else {
      onChangeAllowedDepartments([...allowedDepartments, dept]);
    }
  };

  const toggleLevel = (lvl: string) => {
    if (allowedLevels.includes(lvl)) {
      onChangeAllowedLevels(allowedLevels.filter((l) => l !== lvl));
    } else {
      onChangeAllowedLevels([...allowedLevels, lvl]);
    }
  };

  return (
    <fieldset className="audience">
      <legend>Who can see this?</legend>
      <label>
        <Eye size={17} />
        <select aria-label="Audience" value={privacy} onChange={(e) => select(e.target.value as PrivacyType)}>
          <option value="public">Everyone</option>
          <option value="department" disabled={!userDept}>
            My department · {userDept || "Unavailable"}
          </option>
          <option value="level" disabled={!userLevel}>
            My level · {userLevel || "Unavailable"}
          </option>
          <option value="custom">Choose departments and levels</option>
        </select>
      </label>
      {privacy === "custom" && (
        <div className="audience-panel">
          <p>Choose at least one level or department. If you choose both, readers must match both.</p>
          <div className="flex flex-wrap gap-1">
            {LEVELS.map((level) => (
              <button
                key={level}
                type="button"
                aria-pressed={allowedLevels.includes(level)}
                onClick={() => toggleLevel(level)}
              >
                {level}
              </button>
            ))}
          </div>
          <input
            type="search"
            placeholder="Find a department"
            aria-label="Find a department"
            value={term}
            onChange={(e) => setTerm(e.target.value)}
          />
          <div className="dept-list">
            {DEPARTMENTS.filter((d) => d.name.toLowerCase().includes(term.toLowerCase())).map(({ name }) => (
              <label key={name}>
                <input
                  type="checkbox"
                  checked={allowedDepartments.includes(name)}
                  onChange={() => toggleDept(name)}
                />
                {name}
              </label>
            ))}
          </div>
          <p aria-live="polite">
            {allowedDepartments.length} {allowedDepartments.length === 1 ? "department" : "departments"} ·{" "}
            {allowedLevels.length} {allowedLevels.length === 1 ? "level" : "levels"} selected
          </p>
        </div>
      )}
    </fieldset>
  );
}

"use client";
import { useState } from "react";
import { Shield, Eye, GraduationCap, School, Users, Check, ChevronDown } from "lucide-react";
import { DEPARTMENTS, LEVELS, FACULTIES } from "@/constants/departments";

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
  userLevel = ""
}: PrivacySelectorProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [showCustomOpts, setShowCustomOpts] = useState(false);

  const getPrivacyLabel = () => {
    switch (privacy) {
      case "public": return "Public (Everyone)";
      case "department": return `My Department (${userDept || "Department Only"})`;
      case "level": return `My Level (${userLevel ? userLevel + 'L' : "Level Only"})`;
      case "custom": return "Custom Audience";
      default: return "Public (Everyone)";
    }
  };

  const handleSelectType = (type: PrivacyType) => {
    onChangePrivacy(type);
    if (type === "department" && userDept) {
      onChangeAllowedDepartments([userDept]);
    } else if (type === "level" && userLevel) {
      onChangeAllowedLevels([userLevel]);
    } else if (type === "public") {
      onChangeAllowedDepartments([]);
      onChangeAllowedLevels([]);
    }
    setIsOpen(false);
  };

  const toggleDept = (dept: string) => {
    if (allowedDepartments.includes(dept)) {
      onChangeAllowedDepartments(allowedDepartments.filter(d => d !== dept));
    } else {
      onChangeAllowedDepartments([...allowedDepartments, dept]);
    }
  };

  const toggleLevel = (lvl: string) => {
    if (allowedLevels.includes(lvl)) {
      onChangeAllowedLevels(allowedLevels.filter(l => l !== lvl));
    } else {
      onChangeAllowedLevels([...allowedLevels, lvl]);
    }
  };

  return (
    <div className="space-y-3">
      <label className="block text-sm font-semibold text-text-secondary">Visibility & Privacy</label>
      
      <div className="relative">
        <button
          type="button"
          onClick={() => setIsOpen(!isOpen)}
          className="w-full h-10 bg-white/[0.05] hover:bg-white/[0.08] border border-white/10 rounded-lg px-3.5 flex items-center justify-between text-text-primary text-[13px] font-medium transition-all"
        >
          <div className="flex items-center gap-2">
            <Shield className="w-4 h-4 text-brand-light" />
            <span>{getPrivacyLabel()}</span>
          </div>
          <ChevronDown className={`w-4 h-4 text-text-muted transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`} />
        </button>

        {isOpen && (
          <div className="absolute top-[calc(100%+6px)] left-0 right-0 bg-bg-surface-3 border border-white/[0.12] rounded-xl p-1.5 z-50 shadow-[0_8px_24px_rgba(0,0,0,0.5)]">
            <button
              type="button"
              onClick={() => handleSelectType("public")}
              className={`w-full text-left px-3.5 py-2.5 rounded-lg text-[13px] font-medium flex items-center justify-between transition-all ${
                privacy === "public" ? "bg-brand/[0.14] text-brand-light font-semibold" : "text-text-muted hover:bg-white/[0.05]"
              }`}
            >
              <div className="flex items-center gap-2.5">
                <Eye className="w-4 h-4 shrink-0" />
                <div>
                  <p className="font-semibold text-text-primary text-[13px]">Public</p>
                  <p className="text-[10.5px] text-text-disabled mt-0.5">Anyone on AcadeSphere can view</p>
                </div>
              </div>
              {privacy === "public" && <Check className="w-4 h-4 text-brand-light" />}
            </button>

            {userDept && (
              <button
                type="button"
                onClick={() => handleSelectType("department")}
                className={`w-full text-left px-3.5 py-2.5 rounded-lg text-[13px] font-medium flex items-center justify-between transition-all ${
                  privacy === "department" ? "bg-brand/[0.14] text-brand-light font-semibold" : "text-text-muted hover:bg-white/[0.05]"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <School className="w-4 h-4 shrink-0" />
                  <div>
                    <p className="font-semibold text-text-primary text-[13px]">Only My Department</p>
                    <p className="text-[10.5px] text-text-disabled mt-0.5">Only students of {userDept}</p>
                  </div>
                </div>
                {privacy === "department" && <Check className="w-4 h-4 text-brand-light" />}
              </button>
            )}

            {userLevel && (
              <button
                type="button"
                onClick={() => handleSelectType("level")}
                className={`w-full text-left px-3.5 py-2.5 rounded-lg text-[13px] font-medium flex items-center justify-between transition-all ${
                  privacy === "level" ? "bg-brand/[0.14] text-brand-light font-semibold" : "text-text-muted hover:bg-white/[0.05]"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <GraduationCap className="w-4 h-4 shrink-0" />
                  <div>
                    <p className="font-semibold text-text-primary text-[13px]">Only My Level</p>
                    <p className="text-[10.5px] text-text-disabled mt-0.5">Only students in {userLevel} Level</p>
                  </div>
                </div>
                {privacy === "level" && <Check className="w-4 h-4 text-brand-light" />}
              </button>
            )}

            <button
              type="button"
              onClick={() => handleSelectType("custom")}
              className={`w-full text-left px-3.5 py-2.5 rounded-lg text-[13px] font-medium flex items-center justify-between transition-all ${
                privacy === "custom" ? "bg-brand/[0.14] text-brand-light font-semibold" : "text-text-muted hover:bg-white/[0.05]"
              }`}
            >
              <div className="flex items-center gap-2.5">
                <Users className="w-4 h-4 shrink-0" />
                <div>
                  <p className="font-semibold text-text-primary text-[13px]">Custom Audience</p>
                  <p className="text-[10.5px] text-text-disabled mt-0.5">Select specific departments or levels</p>
                </div>
              </div>
              {privacy === "custom" && <Check className="w-4 h-4 text-brand-light" />}
            </button>
          </div>
        )}
      </div>

      {privacy === "custom" && (
        <div className="p-4 rounded-xl border border-white/[0.08] bg-white/[0.02] space-y-4">
          <div>
            <span className="block text-xs font-semibold text-text-muted mb-2">Restricted Levels (Optional)</span>
            <div className="flex flex-wrap gap-1.5">
              {LEVELS.map(lvl => {
                const isActive = allowedLevels.includes(lvl);
                return (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => toggleLevel(lvl)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border transition-all ${
                      isActive ? "bg-brand/[0.12] text-brand-light border-brand/40 shadow-xs" : "bg-white/[0.03] text-text-muted border-white/[0.08] hover:bg-white/[0.06]"
                    }`}
                  >
                    {lvl}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="block text-xs font-semibold text-text-muted">Restricted Departments (Optional)</span>
              <button 
                type="button"
                onClick={() => setShowCustomOpts(!showCustomOpts)}
                className="text-[11px] font-bold text-brand-light hover:underline"
              >
                {showCustomOpts ? "Hide List" : "Show List"}
              </button>
            </div>
            {showCustomOpts ? (
              <div className="max-h-[160px] overflow-y-auto border border-white/[0.08] rounded-lg p-2.5 bg-black/20 space-y-1">
                {DEPARTMENTS.map(dept => {
                  const isActive = allowedDepartments.includes(dept.name);
                  return (
                    <button
                      key={dept.name}
                      type="button"
                      onClick={() => toggleDept(dept.name)}
                      className={`w-full text-left px-2 py-1.5 rounded-md text-[11.5px] font-medium flex items-center justify-between transition-all ${
                        isActive ? "bg-brand/10 text-brand-light" : "text-text-muted hover:bg-white/[0.03]"
                      }`}
                    >
                      <span>{dept.emoji} {dept.name}</span>
                      {isActive && <Check className="w-3.5 h-3.5 text-brand-light" />}
                    </button>
                  );
                })}
              </div>
            ) : (
              <p className="text-[11px] text-text-disabled">
                {allowedDepartments.length === 0 ? "All departments allowed. Click 'Show List' to filter." : `${allowedDepartments.length} departments selected.`}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

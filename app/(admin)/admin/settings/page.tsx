"use client";
import { accountFetch } from "@/lib/api-client";

import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import {
  Settings, Shield, Bell, Mail, AlertTriangle,
  Check, Send, Loader2, ToggleLeft, ToggleRight,
} from "lucide-react";
import toast from "react-hot-toast";
import { db } from "@/lib/firebase";
import { doc, getDoc, setDoc, updateDoc, onSnapshot } from "firebase/firestore";

  const Toggle = ({ on, onToggle, danger, label }: { label:string; on: boolean; onToggle: () => void; danger?: boolean }) => (
    <button
      type="button" role="switch" aria-checked={on} aria-label={label}
      onClick={onToggle}
      className={`relative w-11 h-6 rounded-full transition-colors ${
        on
          ? danger ? "bg-error" : "bg-success"
          : "bg-white/10"
      }`}
    >
      <span
        className={`absolute top-1 w-4 h-4 rounded-full bg-white transition-transform shadow-md ${
          on ? "left-6" : "left-1"
        }`}
      />
    </button>
  );

export default function AdminSettingsPage() {
  const { user: admin } = useAuth();
  const [maintenanceMode, setMaintenanceMode] = useState(false);
  const [registrationOpen, setRegistrationOpen] = useState(true);
  const [autoApproval, setAutoApproval] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  const [showAnnouncement, setShowAnnouncement] = useState(false);
  const [testingEmail, setTestingEmail] = useState(false);
  const [maintenanceConfirm, setMaintenanceConfirm] = useState(false);
  const [adminNotificationEmails, setAdminNotificationEmails] = useState("");
  const [advertImage, setAdvertImage] = useState("");
  const [advertLink, setAdvertLink] = useState("");
  const [showAdvert, setShowAdvert] = useState(false);
  const [uploadingAdvert, setUploadingAdvert] = useState(false);
  const [disableUserActivity, setDisableUserActivity] = useState(false);
  const [logoutAllUsers, setLogoutAllUsers] = useState(false);

  // Footer Social Settings
  const [footerWebsite, setFooterWebsite] = useState("");
  const [footerTwitter, setFooterTwitter] = useState("");
  const [footerLinkedin, setFooterLinkedin] = useState("");
  const [footerEmail, setFooterEmail] = useState("");

  // Contact Page Settings
  const [contactPhone, setContactPhone] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [contactLocation, setContactLocation] = useState("");

  const handleAdvertUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingAdvert(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await accountFetch("/api/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to upload image");
      setAdvertImage(data.url);
      await updateSetting("advertImage", data.url);
      toast.success("Advert image uploaded successfully");
    } catch (err: unknown) {
      toast.error((err instanceof Error ? err.message : "Please try again.") || "Failed to upload image");
    } finally {
      setUploadingAdvert(false);
    }
  };

  useEffect(() => {
    const unsub = onSnapshot(doc(db, "settings", "global"), (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        setMaintenanceMode(data.maintenanceMode ?? false);
        setRegistrationOpen(data.registrationOpen ?? true);
        setAutoApproval(data.autoApproval ?? false);
        setAnnouncement(data.announcement ?? "");
        setShowAnnouncement(!!data.announcement);
        setAdminNotificationEmails(data.adminNotificationEmails ?? "");
        setAdvertImage(data.advertImage ?? "");
        setAdvertLink(data.advertLink ?? "");
        setShowAdvert(data.showAdvert ?? false);
        setDisableUserActivity(data.disableUserActivity ?? false);
        setLogoutAllUsers(data.logoutAllUsers ?? false);

        // Fetch socials
        setFooterWebsite(data.footerWebsite ?? "");
        setFooterTwitter(data.footerTwitter ?? "");
        setFooterLinkedin(data.footerLinkedin ?? "");
        setFooterEmail(data.footerEmail ?? "");

        // Fetch contact details
        setContactPhone(data.contactPhone ?? "");
        setContactEmail(data.contactEmail ?? "");
        setContactLocation(data.contactLocation ?? "");
      }
    });
    return () => unsub();
  }, []);

  const updateSetting = async (key: string, value: string | boolean) => {
    try {
      const ref = doc(db, "settings", "global");
      const snap = await getDoc(ref);
      if (!snap.exists()) {
        await setDoc(ref, { [key]: value });
      } else {
        await updateDoc(ref, { [key]: value });
      }
    } catch (err: unknown) {
      toast.error("Failed to update setting: " + (err instanceof Error ? err.message : "Please try again."));
    }
  };

  const handleMaintenanceToggle = () => {
    if (!maintenanceMode) {
      setMaintenanceConfirm(true);
    } else {
      updateSetting("maintenanceMode", false);
      toast.success("Maintenance mode disabled");
    }
  };

  const confirmMaintenance = () => {
    updateSetting("maintenanceMode", true);
    setMaintenanceConfirm(false);
    toast.success("Maintenance mode enabled — site is now offline for users");
  };

  const handleTestEmail = async () => {
    if (!admin) return;
    setTestingEmail(true);
    try {
      const res = await accountFetch("/api/send-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({template: "test"}),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to send");
      }
      toast.success("Test email sent to " + admin.email);
    } catch (err: unknown) {
      toast.error((err instanceof Error ? err.message : "Please try again.") || "Failed to send test email");
    } finally {
      setTestingEmail(false);
    }
  };

  return (
    <div style={{ animation: "card-enter 0.4s both" }}>
      {/* Header */}
      <div className="mb-7 pb-5" style={{ borderBottom: "1px solid rgba(255,255,255,0.07)" }}>
        <p className="text-[13px] text-text-disabled flex items-center gap-2 mb-2">
          Admin <span className="text-[12px]">›</span> <span className="text-text-primary">Settings</span>
        </p>
        <h1 className="font-display text-[clamp(24px,2.5vw,32px)] text-text-primary leading-tight mb-1.5">
          Site Settings
        </h1>
        <p className="text-[14px] text-text-muted">Manage platform configuration and operational settings</p>
      </div>

      <div className="space-y-5 max-w-3xl">
        {/* Platform Status */}
        <div className="rounded-2xl overflow-hidden" style={{ background: "rgba(15,15,26,0.8)", border: "1px solid rgba(255,255,255,0.07)" }}>
          <div className="px-[22px] py-[18px] text-[15px] font-bold text-text-primary" style={{ borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
            Platform Status
          </div>
          <div className="p-[22px] space-y-4">
            {/* Maintenance Mode */}
            <div
              className={`flex items-center justify-between gap-4 p-[18px] rounded-[14px] ${
                maintenanceMode ? "border-error/20 bg-error/[0.04]" : ""
              }`}
              style={{ border: maintenanceMode ? "1px solid rgba(239,68,68,0.2)" : "1px solid rgba(255,255,255,0.07)" }}
            >
              <div>
                <p className={`text-[15px] font-bold mb-1 ${maintenanceMode ? "text-error" : "text-text-primary"}`}>
                  Maintenance Mode
                </p>
                <p className="text-[12px] text-text-muted leading-[18px]">
                  When enabled, all users will see a maintenance page. Only super admins can access the site.
                </p>
              </div>
              <Toggle label="Maintenance mode" on={maintenanceMode} onToggle={handleMaintenanceToggle} danger />
            </div>

            {/* Maintenance Mode Sub-Toggles */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div
                className="flex items-center justify-between gap-4 p-[16px] rounded-[12px]"
                style={{ border: "1px solid rgba(255,255,255,0.05)", background: "rgba(255,255,255,0.01)" }}
              >
                <div>
                  <p className="text-[13px] font-bold text-text-primary mb-1">Disable User Activity</p>
                  <p className="text-[11px] text-text-muted leading-[16px]">
                    Block all new posts, comments, writes. Users can only browse existing content.
                  </p>
                </div>
                <Toggle label="Disable user activity" on={disableUserActivity} onToggle={() => {
                  const newVal = !disableUserActivity;
                  updateSetting("disableUserActivity", newVal);
                  toast.success(newVal ? "User activity disabled" : "User activity enabled");
                }} />
              </div>

              <div
                className="flex items-center justify-between gap-4 p-[16px] rounded-[12px]"
                style={{ border: "1px solid rgba(255,255,255,0.05)", background: "rgba(255,255,255,0.01)" }}
              >
                <div>
                  <p className="text-[13px] font-bold text-text-primary mb-1">Evict & Restrict Logins</p>
                  <p className="text-[11px] text-text-muted leading-[16px]">
                    Log out all current users and restrict login access to super admins only.
                  </p>
                </div>
                <Toggle label="Sign out all users" on={logoutAllUsers} onToggle={() => {
                  const newVal = !logoutAllUsers;
                  updateSetting("logoutAllUsers", newVal);
                  toast.success(newVal ? "Eviction/restriction activated" : "Eviction/restriction deactivated");
                }} danger />
              </div>
            </div>

            {/* Registration */}
            <div
              className="flex items-center justify-between gap-4 p-[18px] rounded-[14px]"
              style={{ border: "1px solid rgba(255,255,255,0.07)" }}
            >
              <div>
                <p className="text-[15px] font-bold text-text-primary mb-1">Registration Open</p>
                <p className="text-[12px] text-text-muted leading-[18px]">
                  Allow new students to register on AcadeSphere.
                </p>
              </div>
              <Toggle label="Registration" on={registrationOpen} onToggle={() => {
                const newVal = !registrationOpen;
                updateSetting("registrationOpen", newVal);
                toast.success(newVal ? "Registration opened" : "Registration closed");
              }} />
            </div>

            {/* Auto-approval */}
            <div
              className="flex items-center justify-between gap-4 p-[18px] rounded-[14px]"
              style={{ border: "1px solid rgba(255,255,255,0.07)" }}
            >
              <div>
                <p className="text-[15px] font-bold text-text-primary mb-1">Auto-Approval</p>
                <p className="text-[12px] text-text-muted leading-[18px]">
                  Automatically approve new registrations without admin review. <strong className="text-warning">Not recommended.</strong>
                </p>
              </div>
              <Toggle label="Automatic approval" on={autoApproval} onToggle={() => {
                const newVal = !autoApproval;
                updateSetting("autoApproval", newVal);
                toast.success(newVal ? "Auto-approval enabled" : "Auto-approval disabled");
              }} />
            </div>
          </div>
        </div>

        {/* Announcement Banner */}
        <div className="rounded-2xl overflow-hidden" style={{ background: "rgba(15,15,26,0.8)", border: "1px solid rgba(255,255,255,0.07)" }}>
          <div className="px-[22px] py-[18px] text-[15px] font-bold text-text-primary flex items-center justify-between" style={{ borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
            Announcement Banner
            <Toggle label="Announcement" on={showAnnouncement} onToggle={() => {
              const newVal = !showAnnouncement;
              setShowAnnouncement(newVal);
              updateSetting("announcement", newVal ? announcement : "");
              toast.success(newVal ? "Announcement broadcasted" : "Announcement hidden");
            }} />
          </div>
          <div className="p-[22px]">
            <textarea
              value={announcement}
              onChange={(e) => setAnnouncement(e.target.value)}
              onBlur={() => {
                 if (showAnnouncement) updateSetting("announcement", announcement);
              }}
              placeholder="Enter site-wide announcement text..."
              className="w-full h-20 px-3.5 py-2.5 rounded-[10px] bg-white/[0.04] border border-white/10 text-[14px] text-text-primary resize-none focus:border-brand/50 outline-hidden transition-all mb-3"
            />
            {announcement && showAnnouncement && (
              <div
                className="p-3 rounded-[10px] text-[14px] text-text-secondary"
                style={{ background: "rgba(91,82,242,0.10)", border: "1px solid rgba(91,82,242,0.25)" }}
              >
                📢 {announcement}
              </div>
            )}
          </div>
        </div>

        {/* Custom Advert Banner */}
        <div className="rounded-2xl overflow-hidden" style={{ background: "rgba(15,15,26,0.8)", border: "1px solid rgba(255,255,255,0.07)" }}>
          <div className="px-[22px] py-[18px] text-[15px] font-bold text-text-primary flex items-center justify-between" style={{ borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
            Custom Advert Banner
            <Toggle label="Advertisement" on={showAdvert} onToggle={() => {
              const newVal = !showAdvert;
              setShowAdvert(newVal);
              updateSetting("showAdvert", newVal);
              toast.success(newVal ? "Advert broadcasted" : "Advert hidden");
            }} />
          </div>
          <div className="p-[22px] space-y-4">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-[13px] text-text-muted block">Advert Image</label>
                <span className="text-[11px] text-text-disabled">URL or Upload file</span>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={advertImage}
                  onChange={(e) => {
                    setAdvertImage(e.target.value);
                    updateSetting("advertImage", e.target.value);
                  }}
                  placeholder="https://example.com/banner.png"
                  className="flex-1 h-10 px-3.5 rounded-[10px] bg-white/[0.04] border border-white/10 text-[14px] text-text-primary focus:border-brand/50 outline-hidden transition-all"
                />
                <label className="h-10 px-4 rounded-[10px] bg-brand/10 border border-brand/20 text-brand-light text-[13px] font-semibold flex items-center justify-center cursor-pointer hover:bg-brand/25 transition-all whitespace-nowrap">
                  {uploadingAdvert ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    "Upload File"
                  )}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    disabled={uploadingAdvert}
                    onChange={handleAdvertUpload}
                  />
                </label>
              </div>
              {advertImage && (
                <div className="mt-2.5 relative rounded-lg overflow-hidden border border-white/10 max-h-[140px] bg-black/20 flex items-center justify-center">
                  <img src={advertImage} alt="Advert Preview" className="max-h-[140px] w-full object-cover" />
                </div>
              )}
            </div>
            <div>
              <label className="text-[13px] text-text-muted mb-1.5 block">Advert Destination Link <span className="text-[11px] text-text-disabled">(Optional - leave empty for just a flier)</span></label>
              <input
                type="text"
                value={advertLink}
                onChange={(e) => setAdvertLink(e.target.value)}
                onBlur={() => updateSetting("advertLink", advertLink)}
                placeholder="https://example.com/promo (Optional)"
                className="w-full h-10 px-3.5 rounded-[10px] bg-white/[0.04] border border-white/10 text-[14px] text-text-primary focus:border-brand/50 outline-hidden transition-all"
              />
            </div>
          </div>
        </div>

        {/* Communications Configuration */}
        <div className="rounded-2xl overflow-hidden" style={{ background: "rgba(15,15,26,0.8)", border: "1px solid rgba(255,255,255,0.07)" }}>
          <div className="px-[22px] py-[18px] text-[15px] font-bold text-text-primary" style={{ borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
            Communications
          </div>
          <div className="p-[22px] space-y-4">
            <div
              className="flex items-center gap-3 p-3.5 rounded-[10px]"
              style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.07)" }}
            >
              <div className="w-2.5 h-2.5 rounded-full bg-success shrink-0" style={{ boxShadow: "0 0 8px rgba(16,185,129,0.4)" }} />
              <div className="flex-1">
                <p className="text-[14px] font-semibold text-text-primary">SMTP Connected</p>
                <p className="text-[12px] text-text-muted">{admin?.email || "Administrator"}</p>
              </div>
              <button
                onClick={handleTestEmail}
                disabled={testingEmail}
                className="h-8 px-3 rounded-lg text-[12px] font-semibold flex items-center gap-1.5 transition-all bg-cyan/10 border border-cyan/20 text-cyan hover:bg-cyan/[0.18]"
              >
                {testingEmail ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <><Send className="w-3 h-3" /> Test Email</>}
              </button>
            </div>

            <div
              className="flex items-center gap-3 p-3.5 rounded-[10px]"
              style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.07)" }}
            >
              <div className="w-2.5 h-2.5 rounded-full bg-brand-light shrink-0" style={{ boxShadow: "0 0 8px rgba(113,104,245,0.4)" }} />
              <div className="flex-1">
                <p className="text-[14px] font-semibold text-text-primary">Push Notifications</p>
                <p className="text-[12px] text-text-muted">Test Firebase Cloud Messaging payload</p>
              </div>
              <button
                onClick={async () => {
                   if (!admin?.uid) return;
                   try {
                     const res = await accountFetch("/api/notifications/send", {
                       method: "POST",
                       headers: { "Content-Type": "application/json" },
                       body: JSON.stringify({
                         type: "admin_announcement",
                         recipientId: admin.uid,
                         message: "This is a test push notification from your admin settings!"
                       }),
                     });
                     if (!res.ok) throw new Error("Failed to send");
                     toast.success("Push notification test dispatched to your devices.");
                   } catch (err) {
                     toast.error("Test push failed");
                   }
                }}
                className="h-8 px-3 rounded-lg text-[12px] font-semibold flex items-center gap-1.5 transition-all bg-brand/10 border border-brand/20 text-brand-light hover:bg-brand/[0.18]"
              >
                <Bell className="w-3 h-3" /> Test Push
              </button>
            </div>

            <div className="mt-4 pt-4" style={{ borderTop: "1px solid rgba(255,255,255,0.07)" }}>
              <p className="text-[14px] font-semibold text-text-primary mb-1">Admin Notification Emails</p>
              <p className="text-[12px] text-text-muted mb-3">Comma-separated list of emails that will receive system alerts (e.g., new reports, pending approvals).</p>
              <input
                type="text"
                value={adminNotificationEmails}
                onChange={(e) => setAdminNotificationEmails(e.target.value)}
                onBlur={() => {
                  updateSetting("adminNotificationEmails", adminNotificationEmails);
                  toast.success("Notification emails updated");
                }}
                placeholder="admin@example.edu.ng, support@example.edu.ng"
                className="w-full h-10 px-3.5 rounded-[10px] bg-white/[0.04] border border-white/10 text-[14px] text-text-primary focus:border-brand/50 outline-hidden transition-all"
              />
            </div>
          </div>
        </div>

        {/* Footer & Contact Configuration */}
        <div className="rounded-2xl overflow-hidden" style={{ background: "rgba(15,15,26,0.8)", border: "1px solid rgba(255,255,255,0.07)" }}>
          <div className="px-[22px] py-[18px] text-[15px] font-bold text-text-primary" style={{ borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
            Footer Socials & Contact Page Configuration
          </div>
          <div className="p-[22px] space-y-4">
            <h3 className="text-xs font-bold text-brand-light uppercase tracking-wider mb-2">Footer Social Links</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-[13px] text-text-muted mb-1.5 block">Website URL</label>
                <input
                  type="text"
                  value={footerWebsite}
                  onChange={(e) => setFooterWebsite(e.target.value)}
                  onBlur={() => updateSetting("footerWebsite", footerWebsite)}
                  placeholder="https://esutsphere.vercel.app"
                  className="w-full h-10 px-3.5 rounded-[10px] bg-white/[0.04] border border-white/10 text-[14px] text-text-primary focus:border-brand/50 outline-hidden transition-all"
                />
              </div>
              <div>
                <label className="text-[13px] text-text-muted mb-1.5 block">Twitter / X Link</label>
                <input
                  type="text"
                  value={footerTwitter}
                  onChange={(e) => setFooterTwitter(e.target.value)}
                  onBlur={() => updateSetting("footerTwitter", footerTwitter)}
                  placeholder="https://x.com/yourhandle"
                  className="w-full h-10 px-3.5 rounded-[10px] bg-white/[0.04] border border-white/10 text-[14px] text-text-primary focus:border-brand/50 outline-hidden transition-all"
                />
              </div>
              <div>
                <label className="text-[13px] text-text-muted mb-1.5 block">LinkedIn Link</label>
                <input
                  type="text"
                  value={footerLinkedin}
                  onChange={(e) => setFooterLinkedin(e.target.value)}
                  onBlur={() => updateSetting("footerLinkedin", footerLinkedin)}
                  placeholder="https://linkedin.com/company/yourpage"
                  className="w-full h-10 px-3.5 rounded-[10px] bg-white/[0.04] border border-white/10 text-[14px] text-text-primary focus:border-brand/50 outline-hidden transition-all"
                />
              </div>
              <div>
                <label className="text-[13px] text-text-muted mb-1.5 block">Footer Social Email</label>
                <input
                  type="email"
                  value={footerEmail}
                  onChange={(e) => setFooterEmail(e.target.value)}
                  onBlur={() => updateSetting("footerEmail", footerEmail)}
                  placeholder="socials@example.edu.ng"
                  className="w-full h-10 px-3.5 rounded-[10px] bg-white/[0.04] border border-white/10 text-[14px] text-text-primary focus:border-brand/50 outline-hidden transition-all"
                />
              </div>
            </div>

            <h3 className="text-xs font-bold text-cyan-light uppercase tracking-wider pt-4 mb-2" style={{ borderTop: "1px solid rgba(255,255,255,0.06)" }}>Contact Details</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-[13px] text-text-muted mb-1.5 block">Support Phone Number</label>
                <input
                  type="text"
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  onBlur={() => updateSetting("contactPhone", contactPhone)}
                  placeholder="+234 812 345 6789"
                  className="w-full h-10 px-3.5 rounded-[10px] bg-white/[0.04] border border-white/10 text-[14px] text-text-primary focus:border-brand/50 outline-hidden transition-all"
                />
              </div>
              <div>
                <label className="text-[13px] text-text-muted mb-1.5 block">Support Email Address</label>
                <input
                  type="email"
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  onBlur={() => updateSetting("contactEmail", contactEmail)}
                  placeholder="support@example.edu.ng"
                  className="w-full h-10 px-3.5 rounded-[10px] bg-white/[0.04] border border-white/10 text-[14px] text-text-primary focus:border-brand/50 outline-hidden transition-all"
                />
              </div>
              <div className="md:col-span-2">
                <label className="text-[13px] text-text-muted mb-1.5 block">Physical Campus Location</label>
                <input
                  type="text"
                  value={contactLocation}
                  onChange={(e) => setContactLocation(e.target.value)}
                  onBlur={() => updateSetting("contactLocation", contactLocation)}
                  placeholder="Enugu State University of Science and Technology, Agbani Campus, Enugu, Nigeria"
                  className="w-full h-10 px-3.5 rounded-[10px] bg-white/[0.04] border border-white/10 text-[14px] text-text-primary focus:border-brand/50 outline-hidden transition-all"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Gamification Points */}
        <div className="rounded-2xl overflow-hidden" style={{ background: "rgba(15,15,26,0.8)", border: "1px solid rgba(255,255,255,0.07)" }}>
          <div className="px-[22px] py-[18px] text-[15px] font-bold text-text-primary" style={{ borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
            Gamification Points
          </div>
          <div className="p-[22px]">
            <div className="space-y-3">
              {[
                { action: "Upload a document", points: 10 },
                { action: "Publish a blog post", points: 5 },
                { action: "Receive a like", points: 1 },
                { action: "Receive a comment", points: 2 },
                { action: "Receive a download", points: 3 },
                { action: "Daily login", points: 2 },
                { action: "Account verified", points: 20 },
              ].map((item) => (
                <div key={item.action} className="flex items-center justify-between py-2.5">
                  <span className="text-[14px] text-text-secondary">{item.action}</span>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      defaultValue={item.points}
                      className="w-[70px] h-9 text-center rounded-lg bg-white/[0.04] border border-white/10 text-[14px] font-semibold text-text-primary focus:border-brand/50 outline-hidden transition-all"
                    />
                    <span className="text-[12px] text-text-disabled">pts</span>
                  </div>
                </div>
              ))}
            </div>
            <button className="mt-4 h-10 px-5 rounded-[10px] bg-brand text-white text-[14px] font-semibold hover:bg-brand-light transition-all hover:shadow-[0_0_20px_rgba(91,82,242,0.4)]">
              Save Changes
            </button>
          </div>
        </div>
      </div>

      {/* Maintenance Confirmation Modal */}
      {maintenanceConfirm && (
        <div
          className="fixed inset-0 z-[200] flex items-center justify-center p-4"
          style={{ background: "rgba(8,8,16,0.85)", backdropFilter: "blur(8px)" }}
          onClick={() => setMaintenanceConfirm(false)}
        >
          <div
            className="w-full max-w-[420px] p-8 rounded-[20px]"
            style={{ background: "#1E1E35", border: "1px solid rgba(255,255,255,0.12)", boxShadow: "0 24px 80px rgba(0,0,0,0.6)", animation: "card-enter 0.25s cubic-bezier(0.34,1.56,0.64,1) both" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-14 h-14 rounded-full bg-error/[0.12] border-2 border-error/30 flex items-center justify-center text-2xl mb-4 mx-auto">
              ⚠️
            </div>
            <h2 className="text-[18px] font-bold text-text-primary text-center mb-2">Enable Maintenance Mode?</h2>
            <p className="text-[14px] text-text-muted text-center leading-[22px] mb-6">
              This will take the entire site offline for all users except super admins. Are you sure?
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => setMaintenanceConfirm(false)}
                className="flex-1 h-11 rounded-[10px] text-[14px] font-semibold text-text-muted bg-white/[0.04] border border-white/[0.08] hover:bg-white/[0.08] transition-all"
              >
                Cancel
              </button>
              <button
                onClick={confirmMaintenance}
                className="flex-1 h-11 rounded-[10px] text-[14px] font-bold text-white bg-error hover:bg-red-600 transition-all"
              >
                Enable Maintenance
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

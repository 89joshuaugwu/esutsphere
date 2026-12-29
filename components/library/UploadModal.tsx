"use client";
import { Sheet } from "@/components/ui/Workspace";
import { accountFetch } from "@/lib/api-client";

import { useState } from "react";
import { UploadCloud, CheckCircle } from "lucide-react";
import toast from "react-hot-toast";
import { CONTENT_TYPES } from "@/constants/departments";
import PrivacySelector, { PrivacyType } from "@/components/common/PrivacySelector";
import { useAuth } from "@/hooks/useAuth";

type Step = 1 | 2 | 3;

function currentSession() {
  const date = new Date();
  const first = date.getFullYear() - (date.getMonth() < 8 ? 1 : 0);
  return first + "/" + (first + 1);
}

export default function UploadModal({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const [step, setStep] = useState<Step>(1);
  const [files, setFiles] = useState<File[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [progress, setProgress] = useState(0);

  // Form details
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [contentType, setContentType] = useState("notes");
  const [courseCode, setCourseCode] = useState("");
  const [privacy, setPrivacy] = useState<PrivacyType>("public");
  const [allowedDepartments, setAllowedDepartments] = useState<string[]>([]);
  const [allowedLevels, setAllowedLevels] = useState<string[]>([]);

  const { user } = useAuth();

  if (!isOpen) return null;

  const handleNext = () => {
    if (files.length === 0) return;
    // Validate: if multiple files, ensure they are all images
    if (files.length > 1 && !files.every((f) => f.type.includes("image"))) {
      toast.error("Multi-file upload is only supported for images.");
      return;
    }
    setStep(2);
  };

  const handleUpload = async () => {
    if (files.length === 0 || !user || isUploading) return;
    if (user.approvalStatus !== "approved") {
      toast.error("Approval required to upload.");
      return;
    }
    if (privacy === "custom" && !allowedLevels.length && !allowedDepartments.length) {
      toast.error("Choose a level or department.");
      return;
    }
    if (files.some((file) => file.size > 4 * 1024 * 1024)) {
      toast.error("Each file must be under 4 MB.");
      return;
    }
    setIsUploading(true);
    setProgress(10);

    try {
      // Upload all files in parallel
      const uploadPromises = files.map(async (file, index) => {
        const formData = new FormData();
        formData.append("file", file);
        const res = await accountFetch("/api/upload", {
          method: "POST",
          body: formData,
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Upload failed");
        setProgress(10 + Math.round(((index + 1) / files.length) * 50)); // progress up to 60%
        return data.url as string;
      });

      const uploadedUrls = await Promise.all(uploadPromises);

      const { collection, addDoc, Timestamp } = await import("firebase/firestore");
      const { db } = await import("@/lib/firebase");

      const docRef = await addDoc(collection(db, "documents"), {
        title,
        description,
        fileUrl: uploadedUrls[0],
        fileUrls: uploadedUrls.length > 1 ? uploadedUrls : [],
        isMultiImage: uploadedUrls.length > 1,
        fileType: files[0].type.includes("pdf")
          ? "pdf"
          : files[0].type.includes("image")
            ? "image"
            : files[0].type.includes("word")
              ? "docx"
              : files[0].type.includes("presentation")
                ? "pptx"
                : "audio",
        fileSizeKb: Math.round(files.reduce((acc, f) => acc + f.size, 0) / 1024),
        contentType,
        courseCode: courseCode.toUpperCase(),
        department: user.department || "General",
        faculty: user.faculty || "General",
        level: user.currentLevel || "100L",
        academicSession: currentSession(),
        uploaderId: user.uid,
        uploaderName: user.displayName,
        uploaderUsername: user.username,
        uploaderAvatar: user.profilePicture,
        isLecturerUpload: user.role === "lecturer",
        viewCount: 0,
        downloadCount: 0,
        likesCount: 0,
        commentsCount: 0,
        bookmarksCount: 0,
        isPinned: false,
        isApproved: true,
        isFeatured: false,
        tags: [],
        privacy,
        allowedDepartments,
        allowedLevels,
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now(),
      });

      // Notify subscribers in background
      try {
        const { notifySubscribersOfUpload } = await import("@/lib/firestore");
        notifySubscribersOfUpload(user.uid, user.displayName || user.username || "Someone", docRef.id, title);
      } catch (err) {
        console.error("Failed to notify subscribers of upload:", err);
      }

      setProgress(100);
      setStep(3);
      toast.success("Document uploaded successfully!");
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : "Upload failed");
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <Sheet
      label={["Add study material", "Resource details", "Material added"][step - 1]}
      close={() => {
        if (!isUploading) onClose();
      }}
    >
      <div className="mini-progress">
        {["Files", "Details", "Done"].map((label, i) => (
          <span key={label} aria-current={i + 1 === step ? "step" : undefined} data-done={i < step}>
            {label}
          </span>
        ))}
      </div>
      {step === 1 && (
        <div className="space-y-6">
          <div
            className="bg-brand/5 border-2 border-dashed border-brand/30 rounded-[14px] p-6 sm:p-10 text-center cursor-pointer hover:bg-brand/10 hover:border-brand/60 transition-all group"
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                document.getElementById("doc-upload")?.click();
              }
            }}
            onClick={() => document.getElementById("doc-upload")?.click()}
          >
            <input
              id="doc-upload"
              type="file"
              className="hidden"
              accept=".pdf,.docx,.pptx,.jpg,.png"
              multiple
              onChange={(e) => {
                if (e.target.files) {
                  setFiles(Array.from(e.target.files));
                }
              }}
            />
            <UploadCloud className="w-12 h-12 text-brand/60 group-hover:text-brand mx-auto mb-4 transition-colors" />
            {files.length > 0 ? (
              <div className="space-y-1">
                <p className="text-brand-light font-medium">
                  {files.length} file{files.length > 1 ? "s" : ""} selected
                </p>
                <p className="text-xs text-brand-light/70">
                  {files[0].name} {files.length > 1 ? `and ${files.length - 1} more` : ""}
                </p>
              </div>
            ) : (
              <div className="space-y-1">
                <p className="text-text-primary font-medium group-hover:text-brand-light transition-colors">
                  Choose your files
                </p>
                <p className="text-xs text-text-muted">
                  One PDF, DOCX or PPTX, or several images. Up to 4 MB per file.
                </p>
              </div>
            )}
          </div>

          <button
            onClick={handleNext}
            disabled={files.length === 0}
            className="w-full h-11 bg-brand text-white font-semibold rounded-lg hover:bg-[#473fd6] disabled:opacity-50 disabled:hover:bg-brand transition-all"
          >
            Add details
          </button>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-4 upload-details">
          <div>
            <label className="block text-sm text-text-secondary mb-1">Title</label>
            <input
              aria-label="Title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              type="text"
              className="w-full bg-white/5 border border-[var(--line)] rounded-lg h-10 px-3 text-text-primary outline-hidden focus:border-brand/50 focus:ring-2 focus:ring-brand/20"
              placeholder="MTH 101 lecture notes"
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm text-text-secondary mb-1">Type</label>
              <select
                aria-label="Type"
                value={contentType}
                onChange={(e) => setContentType(e.target.value)}
                className="w-full bg-bg-surface-2 border border-[var(--line)] rounded-lg h-10 px-3 text-text-primary outline-hidden appearance-none"
              >
                {CONTENT_TYPES.map((type) => (
                  <option key={type.value} value={type.value}>
                    {type.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm text-text-secondary mb-1">Course Code</label>
              <input
                aria-label="Course code"
                value={courseCode}
                onChange={(e) => setCourseCode(e.target.value)}
                type="text"
                className="w-full bg-white/5 border border-[var(--line)] rounded-lg h-10 px-3 text-text-primary outline-hidden uppercase"
                placeholder="MTH 101"
              />
            </div>
          </div>
          <div>
            <label className="block text-sm text-text-secondary mb-1">Description</label>
            <textarea
              aria-label="Description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
              className="w-full bg-white/5 border border-[var(--line)] rounded-lg py-2 px-3 text-text-primary outline-hidden resize-none"
              placeholder="Brief description of the content..."
            />
          </div>

          <PrivacySelector
            privacy={privacy}
            onChangePrivacy={setPrivacy}
            allowedDepartments={allowedDepartments}
            onChangeAllowedDepartments={setAllowedDepartments}
            allowedLevels={allowedLevels}
            onChangeAllowedLevels={setAllowedLevels}
            userDept={user?.department}
            userLevel={user?.currentLevel}
          />

          {isUploading && (
            <div className="h-1 bg-white/10 rounded-full overflow-hidden mt-4">
              <div
                className="h-full bg-linear-to-r from-brand to-cyan transition-all duration-300"
                style={{ width: `${progress}%` }}
              />
            </div>
          )}

          <div className="flex gap-3 mt-6">
            <button
              disabled={isUploading}
              onClick={() => setStep(1)}
              className="w-1/3 h-11 bg-white/5 text-text-secondary font-semibold rounded-lg hover:bg-white/10 transition-all border border-[var(--line)]"
            >
              Back
            </button>
            <button
              disabled={isUploading || !title.trim() || !courseCode.trim()}
              onClick={handleUpload}
              className="w-2/3 h-11 bg-brand text-white font-semibold rounded-lg hover:bg-[#473fd6] flex justify-center items-center"
            >
              {isUploading ? (
                <span className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                "Upload material"
              )}
            </button>
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="text-center py-6">
          <div className="w-16 h-16 rounded-full bg-success/15 border-2 border-success/40 flex items-center justify-center mx-auto mb-6">
            <CheckCircle className="w-8 h-8 text-success" />
          </div>
          <h3 className="text-xl font-bold text-text-primary mb-2">Ready to study</h3>
          <p className="text-text-secondary mb-8">Your document has been added to the library.</p>
          <button
            onClick={onClose}
            className="w-full h-11 bg-white/5 text-text-primary font-semibold rounded-lg hover:bg-white/10 border border-[var(--line)]"
          >
            Close
          </button>
        </div>
      )}
    </Sheet>
  );
}

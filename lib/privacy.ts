export interface PrivacyContent {
  privacy?: string;
  allowedDepartments?: string[];
  allowedLevels?: string[];
  authorId?: string;
  uploaderId?: string;
}

export function isContentVisible(content: PrivacyContent, currentUser: { uid: string; role?: string; department?: string; currentLevel?: string } | null | undefined): boolean {
  // If content has no privacy settings or is public, anyone can see it
  if (!content.privacy || content.privacy === "public") {
    return true;
  }

  // If not logged in and content is not public, they can't see it
  if (!currentUser) {
    return false;
  }

  const userId = currentUser.uid;
  const authorId = content.authorId || content.uploaderId;

  // The author can always see their own content
  if (authorId === userId) {
    return true;
  }

  // Super admin can see everything
  if (currentUser.role === "super_admin") {
    return true;
  }

  if (content.privacy === "department") {
    const allowedDepts = content.allowedDepartments || [];
    return allowedDepts.includes(currentUser.department || "");
  }

  if (content.privacy === "level") {
    const allowedLvls = content.allowedLevels || [];
    const userLvl = currentUser.currentLevel ? currentUser.currentLevel.replace("L", "") : "";
    const cleanAllowed = allowedLvls.map((l: string) => l.replace("L", ""));
    return cleanAllowed.includes(userLvl);
  }

  if (content.privacy === "custom") {
    const allowedDepts = content.allowedDepartments || [];
    const allowedLvls = content.allowedLevels || [];

    const matchesDept = allowedDepts.length === 0 || allowedDepts.includes(currentUser.department || "");
    const userLvl = currentUser.currentLevel ? currentUser.currentLevel.replace("L", "") : "";
    const cleanAllowed = allowedLvls.map((l: string) => l.replace("L", ""));
    const matchesLvl = allowedLvls.length === 0 || cleanAllowed.includes(userLvl);

    return matchesDept && matchesLvl;
  }

  return false;
}

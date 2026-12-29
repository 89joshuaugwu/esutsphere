import { db } from "@/lib/firebase";
import { doc, updateDoc, getDoc } from "firebase/firestore";

export const POINTS_RULES = {
  "Study material": 10,
  "Blog article": 5,
  "Feed update": 3,
  "Starting balance": 20,
} as const;

export const BADGES = {
  NOTE_LEGEND: "note_legend",
  TOP_CONTRIBUTOR: "top_contributor",
  RESEARCH_KING: "research_king",
  POPULAR: "popular",
  VIRAL_CONTENT: "viral_content",
  CONSISTENT: "consistent",
};

export async function recalculateUserPointsAndBadges(userId: string) {
  try {
    const { getCountFromServer, query, collection, where } = await import("firebase/firestore");

    // 1. Get stats
    const feedsQ = query(collection(db, "feed"), where("authorId", "==", userId));
    const postsQ = query(collection(db, "posts"), where("authorId", "==", userId));
    const uploadsQ = query(collection(db, "documents"), where("uploaderId", "==", userId));

    const [feedsSnap, postsSnap, uploadsSnap] = await Promise.all([
      getCountFromServer(feedsQ),
      getCountFromServer(postsQ),
      getCountFromServer(uploadsQ),
    ]);

    const feedsCount = feedsSnap.data().count || 0;
    const postsCount = postsSnap.data().count || 0;
    const uploadsCount = uploadsSnap.data().count || 0;

    const calculatedPoints =
      uploadsCount * POINTS_RULES["Study material"] +
      postsCount * POINTS_RULES["Blog article"] +
      feedsCount * POINTS_RULES["Feed update"] +
      POINTS_RULES["Starting balance"];

    // 2. Determine badges
    const userRef = doc(db, "users", userId);
    const current = (await getDoc(userRef)).data();
    if (!current) return null;
    // Keep independently awarded badges when recalculating contribution milestones.
    const badges: string[] = (current.badges || []).filter(
      (b: string) =>
        ![BADGES.NOTE_LEGEND, BADGES.TOP_CONTRIBUTOR, BADGES.RESEARCH_KING, BADGES.CONSISTENT].includes(b),
    );
    if (uploadsCount >= 5) {
      badges.push(BADGES.NOTE_LEGEND);
    }
    if (calculatedPoints >= 100) {
      badges.push(BADGES.TOP_CONTRIBUTOR);
    }
    if (postsCount >= 2) {
      badges.push(BADGES.RESEARCH_KING);
    }
    if (feedsCount >= 10) {
      badges.push(BADGES.CONSISTENT);
    }

    if (current.points !== calculatedPoints || JSON.stringify(current.badges) !== JSON.stringify(badges))
      await updateDoc(userRef, {
        points: calculatedPoints,
        badges: badges,
      });

    return { points: calculatedPoints, badges };
  } catch (error) {
    console.error("Error recalculating points and badges:", error);
    return null;
  }
}

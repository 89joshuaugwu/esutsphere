import { db } from "@/lib/firebase";
import { doc, increment, updateDoc, getDoc, arrayUnion } from "firebase/firestore";

export const POINTS = {
  UPLOAD_DOCUMENT: 10,
  PUBLISH_POST: 5,
  RECEIVE_LIKE: 1,
  RECEIVE_COMMENT: 2,
  RECEIVE_DOWNLOAD: 3,
  COMMENT_ON_CONTENT: 1,
  DAILY_LOGIN: 2,
  ACCOUNT_VERIFIED: 20,
};

export const BADGES = {
  NOTE_LEGEND: 'note_legend',
  TOP_CONTRIBUTOR: 'top_contributor',
  RESEARCH_KING: 'research_king',
  POPULAR: 'popular',
  VIRAL_CONTENT: 'viral_content',
  CONSISTENT: 'consistent',
};

export async function awardPoints(userId: string, points: number, reason: string) {
  try {
    const userRef = doc(db, "users", userId);
    await updateDoc(userRef, {
      points: increment(points)
    });
    await checkAndAwardBadges(userId);
  } catch (error) {
    console.error("Error awarding points:", error);
  }
}

async function checkAndAwardBadges(userId: string) {
  const userRef = doc(db, "users", userId);
  const userSnap = await getDoc(userRef);
  
  if (!userSnap.exists()) return;
  const data = userSnap.data();
  
  const newBadges: string[] = [];
  const currentBadges = data.badges || [];

  if (data.uploadsCount >= 10 && !currentBadges.includes(BADGES.NOTE_LEGEND)) {
    newBadges.push(BADGES.NOTE_LEGEND);
  }
  
  if (data.points >= 500 && !currentBadges.includes(BADGES.TOP_CONTRIBUTOR)) {
    newBadges.push(BADGES.TOP_CONTRIBUTOR);
  }
  
  if (data.followersCount >= 100 && !currentBadges.includes(BADGES.POPULAR)) {
    newBadges.push(BADGES.POPULAR);
  }

  if (newBadges.length > 0) {
    await updateDoc(userRef, {
      badges: arrayUnion(...newBadges)
    });
  }
}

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
      getCountFromServer(uploadsQ)
    ]);
    
    const feedsCount = feedsSnap.data().count || 0;
    const postsCount = postsSnap.data().count || 0;
    const uploadsCount = uploadsSnap.data().count || 0;
    
    // Let's compute actual points based on stats:
    // UPLOAD_DOCUMENT = 10 pts
    // PUBLISH_POST = 5 pts
    // FEED_POST = 3 pts
    const calculatedPoints = (uploadsCount * 10) + (postsCount * 5) + (feedsCount * 3) + 20; // 20 baseline points for onboarding/verification
    
    // 2. Determine badges
    const badges: string[] = [];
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
    
    const userRef = doc(db, "users", userId);
    await updateDoc(userRef, {
      points: calculatedPoints,
      badges: badges
    });
    
    return { points: calculatedPoints, badges };
  } catch (error) {
    console.error("Error recalculating points and badges:", error);
    return null;
  }
}

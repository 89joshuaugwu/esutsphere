import { isContentVisible } from './privacy';

export interface ScoredContent {
  authorId?: string;
  uploaderId?: string;
  department?: string;
  createdAt?: any;
  likesCount?: number;
  commentsCount?: number;
  downloadCount?: number;
  privacy?: string;
  allowedDepartments?: string[];
  allowedLevels?: string[];
}

export function rankContent<T extends ScoredContent>(
  items: T[], 
  user: any, 
  followingIds: string[] = []
): T[] {
  // First, filter out any items that the user doesn't have permission to see
  const visibleItems = items.filter(item => isContentVisible(item, user));

  if (!user) {
    // If not logged in, just return visible items (which will only be public items)
    return visibleItems;
  }

  // Calculate score for each item:
  const scoredItems = visibleItems.map(item => {
    let score = 0;
    const authorId = item.authorId || item.uploaderId;
    const itemDept = item.department || "";

    // 1. Follower affinity:
    const isFollowing = authorId ? followingIds.includes(authorId) : false;
    if (isFollowing) {
      // 50-80% preference means a high baseline score
      score += 100;
    }

    // 2. Department affinity:
    const isOwnDept = itemDept && itemDept === user.department;
    if (isOwnDept) {
      // 55-70% preference means a solid boost
      score += 80;
    } else if (itemDept) {
      // Other department: lower score boost
      score += 30;
    }

    // 3. Recency decay:
    // Items that are newer get a boost
    let createdAtSecs = 0;
    if (item.createdAt) {
      if (typeof item.createdAt.seconds === 'number') {
        createdAtSecs = item.createdAt.seconds;
      } else if (item.createdAt.toDate) {
        createdAtSecs = item.createdAt.toDate().getTime() / 1000;
      } else {
        createdAtSecs = new Date(item.createdAt).getTime() / 1000;
      }
    }
    
    if (createdAtSecs > 0) {
      const nowSecs = Date.now() / 1000;
      const ageInHours = Math.max(0, (nowSecs - createdAtSecs) / 3600);
      // Decay: subtract points for age (decay 2 points per hour, up to 100)
      const recencyBoost = Math.max(0, 100 - ageInHours * 2);
      score += recencyBoost;
    }

    // 4. Engagement boost (likes, downloads, comments):
    const likes = item.likesCount || 0;
    const comments = item.commentsCount || 0;
    const downloads = item.downloadCount || 0;
    score += (likes * 2) + (comments * 3) + (downloads * 4);

    return { item, score };
  });

  // Sort by score in descending order
  return scoredItems.sort((a, b) => b.score - a.score).map(x => x.item);
}

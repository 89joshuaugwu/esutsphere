import { accountFetch } from "@/lib/api-client";
import { db } from "@/lib/firebase";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  addDoc,
  query,
  where,
  orderBy,
  limit,
  startAfter,
  increment,
  serverTimestamp,
  writeBatch,
  DocumentSnapshot,
  QueryConstraint,
} from "firebase/firestore";
import type {
  User,
  Document,
  Post,
  Comment,
  Reaction,
  ReactionType,
  Bookmark,
  Notification,
  Report,
  DocumentFilters,
  SearchRecord,
} from "@/types";

// ─── USERS ───────────────────────────────────────────────────────

export async function getUserByUid(uid: string): Promise<User | null> {
  try {
    const snap = await getDoc(doc(db, "users", uid));
    return snap.exists() ? (snap.data() as User) : null;
  } catch (error) {
    console.error("Error fetching user:", error);
    return null;
  }
}

export type MemberProfile = Pick<
  User,
  | "uid"
  | "username"
  | "displayName"
  | "profilePicture"
  | "bio"
  | "socials"
  | "coverPhoto"
  | "department"
  | "currentLevel"
  | "points"
  | "badges"
  | "isVerified"
  | "followersCount"
  | "followingCount"
  | "postsCount"
  | "feedsCount"
  | "uploadsCount"
  | "totalDownloads"
> & { createdAt?: { seconds: number } };

async function profileRequest(username: string, available: boolean) {
  return accountFetch("/api/profile", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, available }),
  });
}

export async function getUserByUsername(username: string): Promise<MemberProfile | null> {
  const result = await profileRequest(username, false);
  if (result.status === 404) return null;
  if (!result.ok) throw new Error("Member service unavailable");
  return result.json();
}

export async function checkUsernameAvailable(username: string): Promise<boolean> {
  const result = await profileRequest(username, true);
  if (!result.ok) throw new Error("Could not check username.");
  return (await result.json()).available === true;
}

export async function createUserDoc(uid: string, data: Partial<User>): Promise<void> {
  try {
    await setDoc(doc(db, "users", uid), {
      ...data,
      uid,
      followersCount: 0,
      followingCount: 0,
      uploadsCount: 0,
      totalLikesReceived: 0,
      totalDownloads: 0,
      points: 0,
      badges: [],
      isVerified: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      lastActiveAt: serverTimestamp(),
    });
  } catch (error) {
    console.error("Error creating user doc:", error);
    throw error;
  }
}

export async function updateUserDoc(uid: string, data: Partial<User>): Promise<void> {
  try {
    await updateDoc(doc(db, "users", uid), {
      ...data,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    console.error("Error updating user:", error);
    throw error;
  }
}

// ─── DOCUMENTS ───────────────────────────────────────────────────

export async function getDocuments(
  filters: DocumentFilters,
  lastDoc?: DocumentSnapshot,
  pageSize = 18,
): Promise<{ docs: Document[]; lastDoc: DocumentSnapshot | null }> {
  try {
    const constraints: QueryConstraint[] = [
      where("isApproved", "==", true),
      orderBy(filters.sortBy, "desc"),
      limit(pageSize),
    ];

    if (filters.contentType) constraints.push(where("contentType", "==", filters.contentType));
    if (filters.department) constraints.push(where("department", "==", filters.department));
    if (filters.level) constraints.push(where("level", "==", filters.level));
    if (filters.isLecturerUpload) constraints.push(where("isLecturerUpload", "==", true));
    if (lastDoc) constraints.push(startAfter(lastDoc));

    const q = query(collection(db, "documents"), ...constraints);
    const snap = await getDocs(q);

    return {
      docs: snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Document),
      lastDoc: snap.docs.length > 0 ? snap.docs[snap.docs.length - 1] : null,
    };
  } catch (error) {
    console.error("Error fetching documents:", error);
    return { docs: [], lastDoc: null };
  }
}

export async function getDocumentById(docId: string): Promise<Document | null> {
  try {
    const snap = await getDoc(doc(db, "documents", docId));
    return snap.exists() ? ({ id: snap.id, ...snap.data() } as Document) : null;
  } catch (error) {
    console.error("Error fetching document:", error);
    return null;
  }
}

export async function createDocument(
  data: Omit<Document, "id" | "createdAt" | "updatedAt">,
): Promise<string> {
  try {
    const docRef = await addDoc(collection(db, "documents"), {
      ...data,
      viewCount: 0,
      downloadCount: 0,
      likesCount: 0,
      commentsCount: 0,
      bookmarksCount: 0,
      isPinned: false,
      isApproved: true,
      isFeatured: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    // Update uploader's upload count
    await updateDoc(doc(db, "users", data.uploaderId), {
      uploadsCount: increment(1),
    });
    return docRef.id;
  } catch (error) {
    console.error("Error creating document:", error);
    throw error;
  }
}

export async function incrementDocView(docId: string): Promise<void> {
  try {
    await updateDoc(doc(db, "documents", docId), { viewCount: increment(1) });
  } catch (error) {
    console.error("Error incrementing view:", error);
  }
}

export async function incrementDocDownload(docId: string, uploaderId: string): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, "documents", docId), { downloadCount: increment(1) });
    batch.update(doc(db, "users", uploaderId), { totalDownloads: increment(1) });
    await batch.commit();
  } catch (error) {
    console.error("Error incrementing download:", error);
  }
}

// ─── POSTS (Blog) ────────────────────────────────────────────────

export async function getPosts(
  lastDoc?: DocumentSnapshot,
  pageSize = 20,
): Promise<{ posts: Post[]; lastDoc: DocumentSnapshot | null }> {
  try {
    const constraints: QueryConstraint[] = [
      where("isPublished", "==", true),
      orderBy("publishedAt", "desc"),
      limit(pageSize),
    ];
    if (lastDoc) constraints.push(startAfter(lastDoc));

    const q = query(collection(db, "posts"), ...constraints);
    const snap = await getDocs(q);
    return {
      posts: snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Post),
      lastDoc: snap.docs.length > 0 ? snap.docs[snap.docs.length - 1] : null,
    };
  } catch (error) {
    console.error("Error fetching posts:", error);
    return { posts: [], lastDoc: null };
  }
}

export async function getPostBySlug(slug: string): Promise<Post | null> {
  try {
    const q = query(collection(db, "posts"), where("slug", "==", slug), limit(1));
    const snap = await getDocs(q);
    return snap.empty ? null : ({ id: snap.docs[0].id, ...snap.docs[0].data() } as Post);
  } catch (error) {
    console.error("Error fetching post:", error);
    return null;
  }
}

export async function createPost(data: Omit<Post, "id" | "createdAt" | "updatedAt">): Promise<string> {
  try {
    const docRef = await addDoc(collection(db, "posts"), {
      ...data,
      likesCount: 0,
      commentsCount: 0,
      viewCount: 0,
      bookmarksCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      publishedAt: data.isPublished ? serverTimestamp() : null,
    });
    return docRef.id;
  } catch (error) {
    console.error("Error creating post:", error);
    throw error;
  }
}

// ─── REACTIONS ───────────────────────────────────────────────────

export async function toggleReaction(
  userId: string,
  targetId: string,
  targetType: "document" | "post",
  reactionType: ReactionType,
): Promise<boolean> {
  try {
    const reactionId = `${userId}_${targetId}_${reactionType}`;
    const reactionRef = doc(db, "reactions", reactionId);
    const existing = await getDoc(reactionRef);
    const targetRef = doc(db, targetType === "document" ? "documents" : "posts", targetId);

    if (existing.exists()) {
      await deleteDoc(reactionRef);
      await updateDoc(targetRef, { likesCount: increment(-1) });
      return false;
    } else {
      await setDoc(reactionRef, {
        id: reactionId,
        userId,
        targetId,
        targetType,
        reactionType,
        createdAt: serverTimestamp(),
      });
      await updateDoc(targetRef, { likesCount: increment(1) });

      // Trigger Notification
      const targetSnap = await getDoc(targetRef);
      if (targetSnap.exists()) {
        const targetData = targetSnap.data();
        const authorId = targetData.authorId || targetData.uploaderId;
        if (authorId && authorId !== userId) {
          triggerNotification({
            type: "reaction",
            recipientId: authorId,
            senderId: userId,
            message: `reacted ${reactionType} to your ${targetType === "document" ? "document" : "post"}.`,
            targetId,
            targetType,
            data: { reactionType },
          });
        }
      }

      return true;
    }
  } catch (error) {
    console.error("Error toggling reaction:", error);
    throw error;
  }
}

export async function getUserReactions(
  userId: string,
  targetIds: string[],
): Promise<Record<string, ReactionType>> {
  try {
    if (targetIds.length === 0) return {};
    const chunks = chunkArray(targetIds, 30);
    const results: Record<string, ReactionType> = {};

    for (const chunk of chunks) {
      const q = query(
        collection(db, "reactions"),
        where("userId", "==", userId),
        where("targetId", "in", chunk),
      );
      const snap = await getDocs(q);
      snap.docs.forEach((d) => {
        const data = d.data() as Reaction;
        results[data.targetId] = data.reactionType;
      });
    }
    return results;
  } catch (error) {
    console.error("Error fetching user reactions:", error);
    return {};
  }
}

// ─── COMMENTS ────────────────────────────────────────────────────

export async function getComments(targetId: string, targetType: "document" | "post"): Promise<Comment[]> {
  try {
    const q = query(
      collection(db, "comments"),
      where("targetId", "==", targetId),
      where("targetType", "==", targetType),
      where("isDeleted", "==", false),
      orderBy("createdAt", "asc"),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Comment);
  } catch (error) {
    console.error("Error fetching comments:", error);
    return [];
  }
}

export async function addComment(
  data: Omit<Comment, "id" | "createdAt" | "likesCount" | "isDeleted">,
): Promise<string> {
  try {
    const docRef = await addDoc(collection(db, "comments"), {
      ...data,
      likesCount: 0,
      isDeleted: false,
      createdAt: serverTimestamp(),
    });
    // Increment comment count on target
    const targetCollection = data.targetType === "document" ? "documents" : "posts";
    const targetRef = doc(db, targetCollection, data.targetId);
    await updateDoc(targetRef, {
      commentsCount: increment(1),
    });

    // Trigger Notification for comment
    const targetSnap = await getDoc(targetRef);
    if (targetSnap.exists()) {
      const targetData = targetSnap.data();
      const authorId = targetData.authorId || targetData.uploaderId;
      if (authorId && authorId !== data.authorId) {
        triggerNotification({
          type: "comment",
          recipientId: authorId,
          senderId: data.authorId,
          message: `commented on your ${data.targetType === "document" ? "document" : "post"}.`,
          targetId: data.targetId,
          targetType: data.targetType,
        });
      }
    }

    // Check Mentions in Comment Content
    if (data.content) {
      const mentionRegex = /@([a-zA-Z0-9_]+)/g;
      const matches = [...data.content.matchAll(mentionRegex)];
      const usernames = [...new Set(matches.map((match) => match[1]))];

      for (const username of usernames) {
        const userQ = query(collection(db, "users"), where("username", "==", username), limit(1));
        const userSnap = await getDocs(userQ);
        if (!userSnap.empty) {
          const mentionedUid = userSnap.docs[0].id;
          if (mentionedUid !== data.authorId) {
            triggerNotification({
              type: "mention",
              recipientId: mentionedUid,
              senderId: data.authorId,
              message: `mentioned you in a comment on a ${data.targetType === "document" ? "document" : "post"}.`,
              targetId: data.targetId,
              targetType: data.targetType,
            });
          }
        }
      }
    }

    return docRef.id;
  } catch (error) {
    console.error("Error adding comment:", error);
    throw error;
  }
}

// ─── FOLLOWS ─────────────────────────────────────────────────────

export async function toggleFollow(followerId: string, followingId: string): Promise<boolean> {
  try {
    const followId = `${followerId}_${followingId}`;
    const followRef = doc(db, "follows", followId);
    const existing = await getDoc(followRef);
    const batch = writeBatch(db);

    if (existing.exists()) {
      batch.delete(followRef);
      batch.update(doc(db, "users", followerId), { followingCount: increment(-1) });
      batch.update(doc(db, "users", followingId), { followersCount: increment(-1) });
      await batch.commit();
      return false;
    } else {
      batch.set(followRef, {
        id: followId,
        followerId,
        followingId,
        createdAt: serverTimestamp(),
      });
      batch.update(doc(db, "users", followerId), { followingCount: increment(1) });
      batch.update(doc(db, "users", followingId), { followersCount: increment(1) });
      await batch.commit();

      // Trigger Notification
      try {
        const followerDoc = await getDoc(doc(db, "users", followerId));
        const followerData = followerDoc.exists() ? followerDoc.data() : null;
        accountFetch("/api/notifications/send", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            type: "new_follower",
            recipientId: followingId,
            senderId: followerId,
            senderName: followerData?.displayName || followerData?.username || "Someone",
            senderAvatar: followerData?.profilePicture || "",
            message: "started following your profile.",
            targetId: followerId,
            targetType: "user",
            data: {
              senderUsername: followerData?.username || "",
            },
          }),
        }).catch((err) => console.error("Failed to send follow notification:", err));
      } catch (err) {
        console.error("Error sending follow notification:", err);
      }

      return true;
    }
  } catch (error) {
    console.error("Error toggling follow:", error);
    throw error;
  }
}

export async function isFollowing(followerId: string, followingId: string): Promise<boolean> {
  try {
    const followId = `${followerId}_${followingId}`;
    const snap = await getDoc(doc(db, "follows", followId));
    return snap.exists();
  } catch (error) {
    console.error("Error checking follow:", error);
    return false;
  }
}

// ─── SUBSCRIPTIONS (Bell notifications) ──────────────────────────

export async function toggleSubscription(
  subscriberId: string,
  targetId: string,
  currentlySub: boolean,
  notifyOn?: { uploads: boolean; blogPosts: boolean },
) {
  try {
    const subId = `${subscriberId}_${targetId}`;
    const subRef = doc(db, "subscriptions", subId);
    const batch = writeBatch(db);

    if (currentlySub) {
      batch.delete(subRef);
    } else {
      batch.set(subRef, {
        id: subId,
        subscriberId,
        targetId,
        notifyOn: notifyOn || { uploads: true, blogPosts: true },
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      // Ensure they also follow this user
      const followId = `${subscriberId}_${targetId}`;
      const followRef = doc(db, "follows", followId);
      const followSnap = await getDoc(followRef);
      if (!followSnap.exists()) {
        batch.set(followRef, {
          id: followId,
          followerId: subscriberId,
          followingId: targetId,
          createdAt: serverTimestamp(),
        });
        batch.update(doc(db, "users", subscriberId), { followingCount: increment(1) });
        batch.update(doc(db, "users", targetId), { followersCount: increment(1) });
      }
    }

    await batch.commit();
  } catch (error) {
    console.error("Error toggling subscription:", error);
    throw error;
  }
}

export async function getSubscription(subscriberId: string, targetId: string) {
  try {
    const subId = `${subscriberId}_${targetId}`;
    const snap = await getDoc(doc(db, "subscriptions", subId));
    if (snap.exists()) {
      return snap.data() as {
        id: string;
        subscriberId: string;
        targetId: string;
        notifyOn: { uploads: boolean; blogPosts: boolean };
      };
    }
    return null;
  } catch (error) {
    console.error("Error getting subscription:", error);
    return null;
  }
}

export async function updateSubscriptionPrefs(
  subscriberId: string,
  targetId: string,
  notifyOn: { uploads: boolean; blogPosts: boolean },
) {
  try {
    const subId = `${subscriberId}_${targetId}`;
    await updateDoc(doc(db, "subscriptions", subId), {
      notifyOn,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    console.error("Error updating subscription preferences:", error);
    throw error;
  }
}

export async function getSubscribers(targetId: string, contentType: "uploads" | "blogPosts") {
  try {
    const q = query(
      collection(db, "subscriptions"),
      where("targetId", "==", targetId),
      where(`notifyOn.${contentType}`, "==", true),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data().subscriberId as string);
  } catch (error) {
    console.error("Error getting subscribers:", error);
    return [];
  }
}

export async function notifySubscribersOfUpload(
  uploaderId: string,
  uploaderName: string,
  docId: string,
  docTitle: string,
) {
  try {
    const subscriberIds = await getSubscribers(uploaderId, "uploads");
    if (subscriberIds.length === 0) return;

    const sender = await getUserByUid(uploaderId);
    if (!sender) return;

    await accountFetch("/api/notifications/send", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "subscribed_upload",
        recipientId: subscriberIds,
        senderId: uploaderId,
        senderName: uploaderName,
        senderAvatar: sender.profilePicture || "",
        targetId: docId,
        targetType: "document",
        message: `uploaded a new document: "${docTitle}"`,
        data: { docTitle },
      }),
    });
  } catch (err) {
    console.error("Failed to notify subscribers of upload:", err);
  }
}

export async function notifySubscribersOfPost(
  authorId: string,
  authorName: string,
  postId: string,
  postTitle: string,
) {
  try {
    const subscriberIds = await getSubscribers(authorId, "blogPosts");
    if (subscriberIds.length === 0) return;

    const sender = await getUserByUid(authorId);
    if (!sender) return;

    await accountFetch("/api/notifications/send", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "subscribed_post",
        recipientId: subscriberIds,
        senderId: authorId,
        senderName: authorName,
        senderAvatar: sender.profilePicture || "",
        targetId: postId,
        targetType: "post",
        message: `published a new blog post: "${postTitle}"`,
        data: { postTitle },
      }),
    });
  } catch (err) {
    console.error("Failed to notify subscribers of post:", err);
  }
}

// ─── BOOKMARKS ───────────────────────────────────────────────────

export async function toggleBookmark(
  userId: string,
  targetId: string,
  targetType: "document" | "post",
): Promise<boolean> {
  try {
    const bookmarkId = `${userId}_${targetId}`;
    const bookmarkRef = doc(db, "bookmarks", bookmarkId);
    const existing = await getDoc(bookmarkRef);
    const targetCollection = targetType === "document" ? "documents" : "posts";

    if (existing.exists()) {
      await deleteDoc(bookmarkRef);
      await updateDoc(doc(db, targetCollection, targetId), { bookmarksCount: increment(-1) });
      return false;
    } else {
      await setDoc(bookmarkRef, {
        id: bookmarkId,
        userId,
        targetId,
        targetType,
        createdAt: serverTimestamp(),
      });
      await updateDoc(doc(db, targetCollection, targetId), { bookmarksCount: increment(1) });
      return true;
    }
  } catch (error) {
    console.error("Error toggling bookmark:", error);
    throw error;
  }
}

export async function getUserBookmarks(
  userId: string,
  targetType?: "document" | "post",
): Promise<Bookmark[]> {
  try {
    const constraints: QueryConstraint[] = [where("userId", "==", userId), orderBy("createdAt", "desc")];
    if (targetType) constraints.push(where("targetType", "==", targetType));

    const q = query(collection(db, "bookmarks"), ...constraints);
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Bookmark);
  } catch (error) {
    console.error("Error fetching bookmarks:", error);
    return [];
  }
}

async function triggerNotification(opts: {
  type: string;
  recipientId: string;
  senderId: string;
  message: string;
  targetId?: string;
  targetType?: string;
  data?: Record<string, string>;
}) {
  try {
    const sender = await getUserByUid(opts.senderId);
    if (!sender) return;

    await accountFetch("/api/notifications/send", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: opts.type,
        recipientId: opts.recipientId,
        senderId: opts.senderId,
        senderName: sender.displayName || sender.username || "Someone",
        senderAvatar: sender.profilePicture || "",
        targetId: opts.targetId || "",
        targetType: opts.targetType || "",
        message: opts.message,
        data: {
          ...opts.data,
          senderUsername: sender.username || "",
        },
      }),
    });
  } catch (err) {
    console.error("Failed to trigger notification:", err);
  }
}

// ─── NOTIFICATIONS ───────────────────────────────────────────────

export async function getNotifications(
  recipientId: string,
  pageSize = 30,
  lastDoc?: DocumentSnapshot,
): Promise<{ notifications: Notification[]; lastDoc: DocumentSnapshot | null }> {
  try {
    const constraints: QueryConstraint[] = [
      where("recipientId", "==", recipientId),
      orderBy("createdAt", "desc"),
      limit(pageSize),
    ];
    if (lastDoc) constraints.push(startAfter(lastDoc));

    const q = query(collection(db, "notifications"), ...constraints);
    const snap = await getDocs(q);
    return {
      notifications: snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Notification),
      lastDoc: snap.docs.length > 0 ? snap.docs[snap.docs.length - 1] : null,
    };
  } catch (error) {
    console.error("Error fetching notifications:", error);
    return { notifications: [], lastDoc: null };
  }
}

export async function markNotificationRead(notifId: string): Promise<void> {
  try {
    await updateDoc(doc(db, "notifications", notifId), { isRead: true });
  } catch (error) {
    console.error("Error marking notification read:", error);
  }
}

export async function markAllNotificationsRead(recipientId: string): Promise<void> {
  try {
    const q = query(
      collection(db, "notifications"),
      where("recipientId", "==", recipientId),
      where("isRead", "==", false),
    );
    const snap = await getDocs(q);
    const batch = writeBatch(db);
    snap.docs.forEach((d) => batch.update(d.ref, { isRead: true }));
    await batch.commit();
  } catch (error) {
    console.error("Error marking all notifications read:", error);
  }
}

// ─── REPORTS ─────────────────────────────────────────────────────

export async function createReport(data: Omit<Report, "id" | "createdAt" | "status">): Promise<string> {
  try {
    const docRef = await addDoc(collection(db, "reports"), {
      ...data,
      status: "pending",
      createdAt: serverTimestamp(),
    });
    return docRef.id;
  } catch (error) {
    console.error("Error creating report:", error);
    throw error;
  }
}

// ─── ADMIN ───────────────────────────────────────────────────────

export async function getPendingUsers(
  filters?: { department?: string; level?: string },
  pageSize = 20,
): Promise<User[]> {
  try {
    const constraints: QueryConstraint[] = [
      where("approvalStatus", "==", "pending"),
      orderBy("createdAt", "asc"),
      limit(pageSize),
    ];
    if (filters?.department) constraints.push(where("department", "==", filters.department));
    if (filters?.level) constraints.push(where("currentLevel", "==", filters.level));

    const q = query(collection(db, "users"), ...constraints);
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as User);
  } catch (error) {
    console.error("Error fetching pending users:", error);
    return [];
  }
}

export async function approveUser(uid: string): Promise<void> {
  try {
    await updateDoc(doc(db, "users", uid), {
      role: "student",
      approvalStatus: "approved",
      isVerified: true,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    console.error("Error approving user:", error);
    throw error;
  }
}

export async function rejectUser(uid: string, reason: string): Promise<void> {
  try {
    await updateDoc(doc(db, "users", uid), {
      approvalStatus: "rejected",
      rejectionReason: reason,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    console.error("Error rejecting user:", error);
    throw error;
  }
}

// ─── SEARCH ──────────────────────────────────────────────────────

export async function searchIndex(
  searchQuery: string,
  type?: "document" | "post" | "user",
): Promise<SearchRecord[]> {
  try {
    const tokens = searchQuery.toLowerCase().split(/\s+/).filter(Boolean);
    if (tokens.length === 0) return [];

    const constraints: QueryConstraint[] = [where("titleTokens", "array-contains", tokens[0]), limit(20)];
    if (type) constraints.push(where("type", "==", type));

    const q = query(collection(db, "search_index"), ...constraints);
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as SearchRecord);
  } catch (error) {
    console.error("Error searching:", error);
    return [];
  }
}

// ─── FEED QUERIES ────────────────────────────────────────────────

export async function getDeptFeed(
  dept: string,
  lastDoc?: DocumentSnapshot,
  pageSize = 20,
): Promise<{ posts: Post[]; lastDoc: DocumentSnapshot | null }> {
  try {
    const constraints: QueryConstraint[] = [
      where("isPublished", "==", true),
      orderBy("publishedAt", "desc"),
      limit(pageSize),
    ];
    if (lastDoc) constraints.push(startAfter(lastDoc));

    const q = query(collection(db, "posts"), ...constraints);
    const snap = await getDocs(q);
    return {
      posts: snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Post),
      lastDoc: snap.docs.length > 0 ? snap.docs[snap.docs.length - 1] : null,
    };
  } catch (error) {
    console.error("Error fetching dept feed:", error);
    return { posts: [], lastDoc: null };
  }
}

export async function getFollowingFeed(
  uid: string,
  lastDoc?: DocumentSnapshot,
  pageSize = 20,
): Promise<Post[]> {
  try {
    const followsSnap = await getDocs(
      query(collection(db, "follows"), where("followerId", "==", uid), limit(50)),
    );
    const followedIds = followsSnap.docs.map((d) => d.data().followingId as string);
    if (followedIds.length === 0) return [];

    const chunks = chunkArray(followedIds, 30);
    const results: Post[] = [];

    for (const chunk of chunks) {
      const q = query(
        collection(db, "posts"),
        where("authorId", "in", chunk),
        where("isPublished", "==", true),
        orderBy("publishedAt", "desc"),
        limit(pageSize),
      );
      const snap = await getDocs(q);
      results.push(...snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Post));
    }

    return results.sort((a, b) => (b.publishedAt?.seconds ?? 0) - (a.publishedAt?.seconds ?? 0));
  } catch (error) {
    console.error("Error fetching following feed:", error);
    return [];
  }
}

// ─── UTILITY ─────────────────────────────────────────────────────

function chunkArray<T>(arr: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < arr.length; i += size) {
    chunks.push(arr.slice(i, i + size));
  }
  return chunks;
}

export async function resolveMentionRecipients(
  authorId: string,
  usernames: string[],
  hasAll: boolean,
  hasClass: boolean,
): Promise<string[]> {
  const recipients = new Set<string>();

  try {
    const author = await getUserByUid(authorId);
    if (!author) return [];

    const role = author.role as string;

    // 1. Handle @all
    if (hasAll) {
      if (role === "super_admin" || role === "admin") {
        // Super-admin / admin: Gets all users on the platform
        const usersSnap = await getDocs(collection(db, "users"));
        usersSnap.docs.forEach((doc) => {
          if (doc.id !== authorId) {
            recipients.add(doc.id);
          }
        });
      } else if (role === "class_admin") {
        // Class-admin: Gets all users in their class/department
        if (author.department && author.currentLevel) {
          const q = query(
            collection(db, "users"),
            where("department", "==", author.department),
            where("currentLevel", "==", author.currentLevel),
          );
          const usersSnap = await getDocs(q);
          usersSnap.docs.forEach((doc) => {
            if (doc.id !== authorId) {
              recipients.add(doc.id);
            }
          });
        }
      } else {
        // Regular user: Gets all of their followers
        const q = query(collection(db, "follows"), where("followingId", "==", authorId));
        const followsSnap = await getDocs(q);
        followsSnap.docs.forEach((doc) => {
          const followerId = doc.data().followerId;
          if (followerId && followerId !== authorId) {
            recipients.add(followerId);
          }
        });
      }
    }

    // 2. Handle @class
    if (hasClass) {
      if (author.department && author.currentLevel) {
        const q = query(
          collection(db, "users"),
          where("department", "==", author.department),
          where("currentLevel", "==", author.currentLevel),
        );
        const usersSnap = await getDocs(q);
        usersSnap.docs.forEach((doc) => {
          if (doc.id !== authorId) {
            recipients.add(doc.id);
          }
        });
      }
    }

    // 3. Handle specific usernames mentioned
    for (const username of usernames) {
      const lower = username.toLowerCase();
      if (lower === "all" || lower === "class") continue;

      const userQ = query(collection(db, "users"), where("username", "==", username), limit(1));
      const userSnap = await getDocs(userQ);
      if (!userSnap.empty) {
        const uid = userSnap.docs[0].id;
        if (uid !== authorId) {
          recipients.add(uid);
        }
      }
    }
  } catch (error) {
    console.error("Error resolving mention recipients:", error);
  }

  return Array.from(recipients);
}

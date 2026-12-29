import { NextResponse } from "next/server";
import { account, adminApp as getAdminApp, failure, HttpError, jsonBody, limitAction, validId, escapeText, validEmail } from "@/lib/server/access";
import { getAuth } from "firebase-admin/auth";
import { getFirestore, FieldValue } from "firebase-admin/firestore";
import { getMessaging } from "firebase-admin/messaging";
import { notificationEmailTemplate, securityAlertTemplate, accountApprovedTemplate, accountRejectedTemplate } from "@/lib/email-templates";
import nodemailer from "nodemailer";

const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASS },
});

type NotificationType =
  | "new_login" | "new_device" | "account_approved" | "account_rejected"
  | "new_follower" | "new_subscriber" | "reaction" | "comment" | "reply"
  | "mention" | "comment_like" | "subscribed_upload" | "subscribed_post"
  | "download_milestone" | "like_milestone" | "points_milestone"
  | "featured_content" | "admin_announcement";

// Default notification preferences for types missing from user prefs
const TYPE_DEFAULTS: Record<string, { push: boolean; email: boolean }> = {
  new_login: { push: true, email: true },
  new_device: { push: true, email: true },
  account_approved: { push: true, email: true },
  account_rejected: { push: true, email: true },
  new_follower: { push: true, email: false },
  new_subscriber: { push: true, email: false },
  reaction: { push: false, email: false },
  comment: { push: true, email: false },
  reply: { push: true, email: false },
  mention: { push: true, email: false },
  comment_like: { push: false, email: false },
  subscribed_upload: { push: true, email: false },
  subscribed_post: { push: true, email: false },
  download_milestone: { push: true, email: true },
  like_milestone: { push: true, email: false },
  points_milestone: { push: true, email: false },
  featured_content: { push: true, email: true },
  admin_announcement: { push: true, email: false },
};

export async function POST(req: Request) {
  try {
    const {uid:senderId,user} = await account(req);
    const body = await jsonBody(req,32000);
    const {targetId,targetType} = body;
    const type = body.type as NotificationType;
    const messages: Partial<Record<NotificationType,string>> = {
      reaction:"reacted to your post.", comment:"commented on your post.", reply:"replied to your comment.",
      new_follower:"started following you.", new_subscriber:"subscribed to your updates.", comment_like:"liked your comment.",
      mention:"mentioned you.", subscribed_post:"published a new post.", subscribed_upload:"shared new study material."
    };
    const test = type === "admin_announcement" && user.role === "super_admin" && body.recipientId === senderId;
    if (typeof type !== "string" || (!test && !Object.hasOwn(messages,type))) throw new HttpError(403,"Unsupported notification.");
    const message = test ? "AcadeSphere push notifications are working." : messages[type]!;
    const recipients = Array.isArray(body.recipientId) ? [...new Set(body.recipientId)] : [body.recipientId];
    if (!recipients.length || recipients.length > 100 || !recipients.every(validId) ||
        (targetId != null && !validId(targetId)) || (targetType != null && (typeof targetType !== "string" || !/^[a-z_]{1,30}$/.test(targetType))))
      throw new HttpError(400,"Invalid notification.");
    if (recipients.length > 1 && !["mention","subscribed_post","subscribed_upload"].includes(type))
      throw new HttpError(403,"Single recipient required.");
    await limitAction("notifications:"+senderId,20);
    const senderName = String(user.displayName || user.username || "A classmate").slice(0,70);
    const senderAvatar = typeof user.profilePicture === "string" && user.profilePicture.startsWith("https://") ? user.profilePicture : undefined;
    const data: Record<string,string> = {senderUsername: String(user.username || "")};
    const fields = body.data as Record<string,unknown> | undefined;
    for (const key of ["blogSlug","postTitle","docTitle","commentId","postId","reactionType"]) {
      const value = fields?.[key];
      if (typeof value === "string" && /^[\p{L}\p{N} _.-]{1,150}$/u.test(value)) data[key]=value;
    }
    await Promise.all(
      recipients.map((uid) =>
        deliverNotification({
          type, uid, senderId, senderName, senderAvatar,
          targetId:targetId ?? undefined, targetType:targetType ?? undefined, message, data,
        })
      )
    );

    return NextResponse.json({ success: true, delivered: recipients.length });
  } catch (error: unknown) {
    return failure(error);
  }
}

async function deliverNotification(opts: {
  type: NotificationType;
  uid: string;
  senderId?: string;
  senderName?: string;
  senderAvatar?: string;
  targetId?: string;
  targetType?: string;
  message: string;
  data?: Record<string, string>;
}) {
  const { type, uid, senderId, senderName, senderAvatar, targetId, targetType, message, data } = opts;
  const app = getAdminApp();
  const db = getFirestore(app);

  // 1. ALWAYS write in-app notification
  await db.collection("notifications").add({
    recipientId: uid,
    senderId: senderId || null,
    senderName: senderName || null,
    senderAvatar: senderAvatar || null,
    senderUsername: data?.senderUsername || null,
    type,
    message,
    targetId: targetId || null,
    targetType: targetType || null,
    data: data || {},
    isRead: false,
    createdAt: FieldValue.serverTimestamp(),
  });

  // 2. Fetch user preferences
  const userDoc = await db.doc(`users/${uid}`).get();
  const userData = userDoc.exists ? userDoc.data() : null;
  const prefs = userData?.notificationPreferences || {};
  const globalPush = true; // master push toggle: we check if user registered token
  const globalEmail = prefs.emailNotifications !== false; // default true unless explicitly disabled

  // 3. Map backend type to frontend settings key
  let prefKey: string | null = null;
  switch (type) {
    case "new_follower":
    case "new_subscriber":
      prefKey = "newFollowers";
      break;
    case "reaction":
    case "comment_like":
      prefKey = "reactions";
      break;
    case "comment":
      prefKey = "comments";
      break;
    case "reply":
      prefKey = "replies";
      break;
    case "mention":
      prefKey = "mentions";
      break;
    case "subscribed_upload":
    case "subscribed_post":
      prefKey = "newUploads";
      break;
  }

  const typeDefault = TYPE_DEFAULTS[type] || { push: false, email: false };
  let pushEnabled = typeDefault.push;

  if (prefKey) {
    const userPreference = prefs[prefKey];
    if (typeof userPreference === "boolean") {
      pushEnabled = userPreference;
    } else {
      // Fallback to dashboard default settings if not explicitly configured in db
      const dashboardDefaults: Record<string, boolean> = {
        newFollowers: true,
        reactions: true,
        comments: true,
        replies: true,
        mentions: true,
        newUploads: false,
      };
      pushEnabled = dashboardDefaults[prefKey] ?? typeDefault.push;
    }
  }

  // 4. Push notification
  if (globalPush && pushEnabled) {
    await sendPushNotification(app, uid, type, message, data, targetId, targetType, senderName, senderAvatar);
  }

  // 5. Email notification
  if (globalEmail && typeDefault.email) {
    await sendEmailNotification(uid, type, message, data, senderName, db);
  }
}

async function sendPushNotification(
  app: ReturnType<typeof getAdminApp>,
  uid: string,
  type: string,
  message: string,
  data?: Record<string, string>,
  targetId?: string,
  targetType?: string,
  senderName?: string,
  senderAvatar?: string
) {
  try {
    const db = getFirestore(app);
    const messaging = getMessaging(app);

    const devicesSnap = await db
      .collection(`users/${uid}/devices`)
      .where("isActive", "==", true)
      .where("pushEnabled", "==", true)
      .get();

    let tokens: string[] = [];

    if (!devicesSnap.empty) {
      tokens = devicesSnap.docs.map((d) => d.data().fcmToken).filter(Boolean);
    }

    // Fallback: check fcmTokens array on the user document
    if (tokens.length === 0) {
      const userDoc = await db.doc(`users/${uid}`).get();
      if (userDoc.exists) {
        const userTokens = userDoc.data()?.fcmTokens;
        if (Array.isArray(userTokens)) {
          tokens = userTokens;
        }
      }
    }

    if (tokens.length === 0) return;

    const appUrl = process.env.NEXT_PUBLIC_APP_URL || "https://esutsphere.vercel.app";

    // Format descriptive mature title
    let displayTitle = "AcadeSphere";
    switch (type) {
      case "new_follower":
        displayTitle = "👥 New Follower";
        break;
      case "new_subscriber":
        displayTitle = "🔔 New Subscriber";
        break;
      case "reaction":
        displayTitle = "❤️ New Reaction";
        break;
      case "comment":
        displayTitle = "💬 New Comment";
        break;
      case "reply":
        displayTitle = "💬 New Reply";
        break;
      case "mention":
        displayTitle = "🏷️ New Mention";
        break;
      case "subscribed_upload":
        displayTitle = "📚 New Material Uploaded";
        break;
      case "subscribed_post":
        displayTitle = "✍️ New Blog Post";
        break;
      case "account_approved":
        displayTitle = "✅ Account Approved";
        break;
      case "account_rejected":
        displayTitle = "❌ Account Update";
        break;
    }

    // Format descriptive mature body
    let bodyText = message;
    if (senderName && /^[a-z]/.test(message)) {
      bodyText = `${senderName} ${message}`;
    }

    const response = await messaging.sendEachForMulticast({
      tokens,
      data: {
        type,
        title: displayTitle,
        body: bodyText,
        senderAvatar: senderAvatar || "/logo.png",
        targetId: targetId || "",
        targetType: targetType || "",
        ...(data || {})
      },
      webpush: {
        notification: {
          title: displayTitle,
          body: bodyText,
          icon: senderAvatar || "/logo.png",
          badge: "/favicon.png",
          vibrate: [100, 50, 100],
        },
        fcmOptions: { link: `${appUrl}/notifications` },
      },
    });

    // Clean up invalid tokens
    const invalidTokens: string[] = [];
    response.responses.forEach((resp, idx) => {
      if (!resp.success) {
        const code = resp.error?.code;
        if (code === "messaging/invalid-registration-token" || code === "messaging/registration-token-not-registered") {
          invalidTokens.push(tokens[idx]);
        }
      }
    });

    if (invalidTokens.length > 0) {
      const batch = db.batch();
      devicesSnap.docs.forEach((d) => {
        if (invalidTokens.includes(d.data().fcmToken)) {
          batch.update(d.ref, { isActive: false, fcmToken: "" });
        }
      });
      await batch.commit();
    }
  } catch (err) {
    console.error("Push notification failed:", err);
  }
}

async function sendEmailNotification(
  uid: string, type: string, message: string,
  data?: Record<string, string>, senderName?: string,
  db?: FirebaseFirestore.Firestore
) {
  try {
    if (!db) return;
    const userDoc = await db.doc(`users/${uid}`).get();
    if (!userDoc.exists) return;
    const userData = userDoc.data();
    const email = (await getAuth(getAdminApp()).getUser(uid)).email;
    const displayName = escapeText(String(userData?.displayName || "there"));
    if (!email) return;

    // Determine which emails to send to
    let toEmails: string[] = [email];

    // Admin users can have multiple notification emails
    if (userData?.role === "super_admin" && userData?.notificationEmails?.length > 0) {
      toEmails = [...new Set([email, ...userData.notificationEmails])];
    }

    let emailContent;

    switch (type) {
      case "account_approved":
        emailContent = accountApprovedTemplate(displayName);
        break;
      case "account_rejected":
        emailContent = accountRejectedTemplate(displayName, data?.reason || "No reason provided");
        break;
      case "new_login":
      case "new_device":
        emailContent = securityAlertTemplate({
          displayName,
          deviceName: data?.deviceName || "Unknown device",
          isNewDevice: type === "new_device",
          loginTime: new Date().toLocaleString("en-NG", { timeZone: "Africa/Lagos" }),
        });
        break;
      default:
        emailContent = notificationEmailTemplate({
          title: message.split(".")[0],
          message,
          actionUrl: `${process.env.NEXT_PUBLIC_APP_URL || "https://esutsphere.vercel.app"}/notifications`,
          actionLabel: "View on AcadeSphere",
          displayName,
        });
    }

    for (const to of toEmails.filter(validEmail).slice(0,5)) {
      await transporter.sendMail({
        from: `"AcadeSphere" <${process.env.EMAIL_USER}>`,
        to,
        subject: emailContent.subject,
        html: emailContent.html,
      });
    }
  } catch (err) {
    console.error("Email notification failed:", err);
  }
}

import { account, failure, HttpError, jsonBody, limitAction } from "@/lib/server/access";

const fields = ["username", "displayName", "bio", "profilePicture", "coverPhoto", "department",
  "currentLevel", "followersCount", "followingCount", "uploadsCount", "feedsCount", "postsCount",
  "totalDownloads", "points", "badges", "isVerified", "createdAt", "socials.whatsapp", "socials.facebook",
  "socials.twitter", "socials.telegram", "socials.instagram", "socials.email"];

// Never return the user's sign-in email, verification evidence or notification tokens.
export async function POST(req: Request) {
  try {
    const { uid, db, user } = await account(req, false);
    const { username, available, prefix } = await jsonBody(req, 256);
    if (typeof prefix === "string") {
      if (!["approved","pending"].includes(user.approvalStatus)) throw new HttpError(403, "Membership required.");
      if (!/^[a-z0-9_]{0,20}$/.test(prefix)) return Response.json([]);
      await limitAction("people:"+uid,90);
      const result=await db.collection("users").where("username",">=",prefix).where("username","<=",prefix+"\uf8ff")
        .select("approvalStatus","username","displayName","profilePicture","department").limit(20).get();
      return Response.json(result.docs.flatMap(doc=>{
        const {approvalStatus, username, displayName, profilePicture,department}=doc.data();
        if (approvalStatus!=="approved" || typeof displayName!=="string" || !/^[a-z0-9_]{3,20}$/.test(username)) return [];
        return [{id:doc.id,username,displayName,department:typeof department==="string" ? department:"",profilePicture:typeof profilePicture==="string" ? profilePicture : ""}];
      }).slice(0,10));
    }
    if (typeof username !== "string" || !/^[a-z0-9_]{3,20}$/i.test(username)) throw new HttpError(400, "Invalid username.");
    if (available !== true && !["approved","pending"].includes(user.approvalStatus)) throw new HttpError(403, "Membership required.");
    await limitAction("profile:"+uid,60);
    const query = db.collection("users").where("username", "==", username).limit(1);
    if (available === true) return Response.json({ available: (await query.select().get()).empty });
    const doc = (await query.select("approvalStatus",...fields).get()).docs[0];
    if (!doc || (doc.id !== uid && doc.get("approvalStatus") !== "approved")) throw new HttpError(404, "Profile unavailable.");
    const profile = doc.data();
    delete profile.approvalStatus;
    if (profile.createdAt) profile.createdAt = {seconds:profile.createdAt.seconds};
    return Response.json({ ...profile, uid:doc.id });
  } catch (err) { return failure(err); }
}

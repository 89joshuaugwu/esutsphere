import { getFirestore } from "firebase-admin/firestore";
import { getAuth } from "firebase-admin/auth";
import { challenge } from "@/lib/server/otp";
import { adminApp, clientKey, failure, HttpError, keyFor, limitAction } from "@/lib/server/access";

export async function POST(req:Request) {
  try {
    const {code,id,session,purpose} = await challenge(req);
    if (typeof code !== "string" || !/^\d{6}$/.test(code)) throw new HttpError(400,"Enter the six-digit code.");
    await limitAction("verify:"+clientKey(req),50,600000);
    const app = adminApp();
    const db = getFirestore(app);
    const ref = db.collection("otp_codes").doc(id);
    const verified = await db.runTransaction(async tx=>{
      const record = (await tx.get(ref)).data();
      if (!record || record.expiresAt.toMillis() <= Date.now() || record.attempts >= 5) return false;
      if (keyFor(id+code) !== record.codeHash) {
        tx.update(ref,{attempts:record.attempts+1});
        return false;
      }
      tx.delete(ref);
      return true;
    });
    if (!verified) throw new HttpError(400,"This code is incorrect or has expired. Request a new code if needed.");
    if (purpose === "email_verification" && session) {
      const auth = getAuth(app);
      const current = await auth.getUser(session.uid);
      if (current.email !== session.email) throw new HttpError(403,"Email changed. Sign in again.");
      await auth.updateUser(session.uid,{emailVerified:true});
    }
    return Response.json({success:true,verified:true});
  } catch(err) { return failure(err); }
}

import { getStorage } from "firebase-admin/storage";
import { account, canReview, failure, HttpError, limitAction, validId } from "@/lib/server/access";
import { readUpload } from "@/lib/server/uploads";

const bucketName = process.env.VERIFICATION_BUCKET || process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET;

export async function POST(req: Request) {
  try {
    const {app,uid,user} = await account(req,false);
    if (user.approvalStatus === "approved") throw new HttpError(403,"This account is already verified.");
    if (!bucketName) throw new HttpError(503,"The verification service is unavailable. Please contact support.");
    await limitAction("proof:"+uid,5,600000);
    const {file,bytes,ext} = await readUpload(req,"identity");
    // The browser gets only a marker. The object path is always derived from the verified identity.
    await getStorage(app).bucket(bucketName).file("verification/"+uid).save(bytes,{
      resumable:false, metadata:{contentType:file.type, cacheControl:"private, no-store"},
    });
    return Response.json({url:"private:"+uid+"."+ext});
  } catch (err) { return failure(err); }
}

export async function GET(req: Request) {
  try {
    const {user,app,db} = await account(req);
    const targetId = new URL(req.url).searchParams.get("uid");
    if (!validId(targetId) || !bucketName) throw new HttpError(400,"Invalid document request.");
    const target = (await db.collection("users").doc(targetId).get()).data();
    if (!target || !canReview(user,target) || !target.admissionLetterUrl?.startsWith("private:"+targetId+"."))
      throw new HttpError(403,"Reviewer access required.");
    const file = getStorage(app).bucket(bucketName).file("verification/"+targetId);
    const [metadata] = await file.getMetadata();
    const type = metadata.contentType || "";
    if (!["image/png","image/jpeg","image/webp","application/pdf"].includes(type) || Number(metadata.size) > 4194304)
      throw new HttpError(415,"Unsupported file.");
    const [content] = await file.download();
    return new Response(new Uint8Array(content),{headers:{"Content-Type":type,"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}});
  } catch (err) { return failure(err); }
}

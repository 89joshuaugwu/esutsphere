import nodemailer from "nodemailer";
import { randomInt } from "node:crypto";
import { getFirestore } from "firebase-admin/firestore";
import { otpEmailTemplate } from "@/lib/email-templates";
import { challenge } from "@/lib/server/otp";
import { adminApp, clientKey, failure, keyFor, limitAction } from "@/lib/server/access";

const mail = nodemailer.createTransport({
  service:"gmail",auth:{user:process.env.EMAIL_USER,pass:process.env.EMAIL_PASS},
  disableFileAccess:true,disableUrlAccess:true,
});

export async function POST(req:Request) {
  try {
    const {purpose,email,id} = await challenge(req);
    await limitAction("otp-ip:"+clientKey(req),24,600000);
    await limitAction("otp-email:"+email,3,600000);
    const ref = getFirestore(adminApp()).collection("otp_codes").doc(id);
    const code = String(randomInt(100000,1000000));
    const expiresAt = new Date(Date.now()+600000);
    await ref.set({codeHash:keyFor(id+code),attempts:0,expiresAt,deleteAt:expiresAt});
    const content = otpEmailTemplate({code,purpose,expiresInMin:10});
    await mail.sendMail({from:{name:"AcadeSphere",address:process.env.EMAIL_USER || ""},to:email,...content});
    return Response.json({success:true,expiresAt});
  } catch(err) { return failure(err); }
}

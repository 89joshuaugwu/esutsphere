import { randomInt } from "node:crypto";
import { getFirestore } from "firebase-admin/firestore";
import { otpEmailTemplate } from "@/lib/email-templates";
import { challenge } from "@/lib/server/otp";
import { sendEmail } from "@/lib/server/mail";
import { adminApp, clientKey, failure, keyFor, limitAction } from "@/lib/server/access";

export async function POST(req: Request) {
  try {
    const { purpose, email, id } = await challenge(req);
    await limitAction("otp-ip:" + clientKey(req), 24, 600000);
    await limitAction("otp-email:" + email, 3, 600000);
    const ref = getFirestore(adminApp()).collection("otp_codes").doc(id);
    const code = String(randomInt(100000, 1000000));
    const expiresAt = new Date(Date.now() + 600000);
    const written = await ref.set({
      codeHash: keyFor(id + code),
      attempts: 0,
      expiresAt,
      deleteAt: expiresAt,
    });
    try {
      const content = otpEmailTemplate({ code, purpose, expiresInMin: 10 });
      await sendEmail({
        to: email,
        ...content,
        text: `Your AcadeSphere code is ${code}. It expires in 10 minutes. Do not share this code.`,
      });
    } catch (error) {
      // A failed send must never revoke a newer request.
      await ref.delete({ lastUpdateTime: written.writeTime }).catch(() => {});
      throw error;
    }
    return Response.json({ success: true, expiresAt });
  } catch (err) {
    return failure(err);
  }
}

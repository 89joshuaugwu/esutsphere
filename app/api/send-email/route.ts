import nodemailer from "nodemailer";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import { accountApprovedTemplate, accountRejectedTemplate } from "@/lib/email-templates";
import { account, adminApp, canReview, clientKey, escapeText, failure, HttpError, jsonBody, limitAction, validEmail, validId } from "@/lib/server/access";

const transporter = nodemailer.createTransport({
  service: "gmail", auth: { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASS },
  disableFileAccess: true, disableUrlAccess: true,
});

export async function POST(req:Request) {
  try {
    const {template, recipientId, name, email, subject, message} = await jsonBody(req);
    const from = {name:"AcadeSphere", address:process.env.EMAIL_USER || ""};
    if (template === "contact") {
      if (!validEmail(email) || typeof name !== "string" || !name.trim() || name.length > 100 ||
          typeof subject !== "string" || !subject.trim() || subject.length > 150 || /[\r\n]/.test(name+subject) ||
          typeof message !== "string" || !message.trim() || message.length > 4000) throw new HttpError(400,"Check your contact details and message.");
      await limitAction("contact:"+clientKey(req), 4, 600000);
      const settings = (await getFirestore(adminApp()).doc("settings/global").get()).data();
      const recipients = String(settings?.adminNotificationEmails || settings?.contactEmail || process.env.EMAIL_USER || "")
        .split(",").map(value=>value.trim()).filter(validEmail).slice(0,5);
      if (!recipients.length) throw new HttpError(503,"Contact is temporarily unavailable.");
      await transporter.sendMail({from, bcc:recipients, replyTo:email, subject:"[AcadeSphere] "+subject, text:name+" <"+email+">\n\n"+message});
    } else {
      const {user, uid, email:adminEmail, db, app} = await account(req);
      if (!["class_admin","super_admin"].includes(user.role)) throw new HttpError(403,"Administrator access required.");
      await limitAction("admin-mail:"+uid, 40);
      if (template === "test" && user.role === "super_admin" && validEmail(adminEmail)) {
        await transporter.sendMail({from,to:adminEmail,subject:"AcadeSphere email test",text:"Your outgoing mail settings work."});
      } else {
        if (!validId(recipientId) || (template !== "account_approved" && template !== "account_rejected")) throw new HttpError(400,"Invalid notification.");
        const target = (await db.collection("users").doc(recipientId).get()).data();
        if (!target || !canReview(user,target) || "account_"+target.approvalStatus !== template) throw new HttpError(403,"Review required.");
        const to = (await getAuth(app).getUser(recipientId)).email;
        if (!validEmail(to)) throw new HttpError(400,"No email available.");
        const displayName = escapeText(String(target.displayName || "there"));
        const content = template === "account_approved" ? accountApprovedTemplate(displayName) : accountRejectedTemplate(displayName,escapeText(String(target.rejectionReason || "Contact your class administrator.")));
        await transporter.sendMail({from,to,...content});
      }
    }
    return Response.json({success:true});
  } catch (error) { return failure(error); }
}

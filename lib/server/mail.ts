import "server-only";
import nodemailer, { type SendMailOptions } from "nodemailer";
import { HttpError, validEmail } from "./access";

const user = process.env.EMAIL_USER?.trim() || "";
// Gmail displays its app passwords in groups separated by spaces.
const pass = process.env.EMAIL_PASS?.replace(/\s+/g, "") || "";
const sender = { name: "AcadeSphere", address: user };

const transport = nodemailer.createTransport({
  host: "smtp.gmail.com",
  port: 465,
  secure: true,
  auth: { user, pass },
  connectionTimeout: 10000,
  greetingTimeout: 10000,
  socketTimeout: 15000,
  disableFileAccess: true,
  disableUrlAccess: true,
});

export async function sendEmail(message: Omit<SendMailOptions, "from">) {
  if (!validEmail(user) || !pass) {
    console.error("Mail is not configured.");
    throw new HttpError(503, "Email delivery is unavailable. Please contact support. (M01)");
  }
  try {
    const result = await transport.sendMail({ ...message, from: sender });
    if (!result.accepted.length) throw new Error("No recipients accepted");
  } catch (err) {
    const code = err instanceof Error && "code" in err ? err.code : undefined;
    // Never log SMTP responses, addresses, provider credentials or email content.
    if (code === "EAUTH") {
      console.error("The mail provider rejected the sending account.");
      throw new HttpError(503, "Email delivery is unavailable. Please contact support. (M02)");
    }
    if (code === "ETIMEDOUT" || code === "ECONNECTION" || code === "ESOCKET" || code === "EDNS") {
      console.error("Mail connection failed.");
      throw new HttpError(504, "Email delivery timed out. Try again later.");
    }
    console.error("The mail provider could not accept the message.");
    throw new HttpError(502, "Email could not be delivered. Please try again later.");
  }
}

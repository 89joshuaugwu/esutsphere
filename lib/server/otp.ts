import { account, HttpError, jsonBody, keyFor, validEmail } from "./access";

export async function challenge(req:Request) {
  const body = await jsonBody(req,2000);
  const {purpose,code} = body;
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!validEmail(email) || (purpose !== "email_verification" && purpose !== "two_factor" && purpose !== "link_password"))
    throw new HttpError(400,"Invalid verification request.");
  // The login challenge happens after the primary session has been signed out.
  const session = purpose === "two_factor" ? null : await account(req,false);
  if (session && session.email?.toLowerCase() !== email) throw new HttpError(403,"Email does not match.");
  const id = keyFor([purpose,email,session?.uid || ""].join("|"));
  return {purpose,email,code,id,session} as const;
}

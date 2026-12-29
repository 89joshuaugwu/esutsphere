import { v2 as cloudinary, type UploadApiResponse } from "cloudinary";
import { account, failure, HttpError, limitAction } from "@/lib/server/access";
import { readUpload } from "@/lib/server/uploads";

export async function POST(req:Request) {
  try {
    const {uid,user} = await account(req,false);
    if (user.approvalStatus === "rejected") throw new HttpError(403,"Account review required.");
    await limitAction("upload:"+uid,20);
    const approved = user.approvalStatus === "approved";
    const {file,bytes:content,ext} = await readUpload(req,approved ? "material" : "image");
    const name = process.env.CLOUDINARY_CLOUD_NAME || process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME || "dls1uradw";
    const resource = ["pdf","docx","pptx"].includes(ext) ? "raw" : "image";
    const apiKey = process.env.CLOUDINARY_API_KEY;
    const apiSecret = process.env.CLOUDINARY_API_SECRET;
    if (apiKey || apiSecret) {
      if (!apiKey || !apiSecret || !process.env.CLOUDINARY_CLOUD_NAME)
        throw new HttpError(503,"Media uploads are temporarily unavailable.");
      const uploaded = await new Promise<UploadApiResponse>((resolve, reject) => {
        cloudinary.uploader.upload_stream({
          cloud_name:name, api_key:apiKey, api_secret:apiSecret, resource_type:resource,
          folder:"acadesphere/"+uid, overwrite:false, public_id:crypto.randomUUID()+(resource==="raw" ? "."+ext : ""),
        }, (error,result) => {
          if (error || !result) reject(new HttpError(502,"Upload failed. Please try again."));
          else resolve(result);
        }).end(content);
      });
      return Response.json({url:uploaded.secure_url,format:uploaded.format || ext,bytes:uploaded.bytes});
    }
    // Existing deployments can continue using the public material preset during migration.
    const data = new FormData();
    data.set("file",file,"upload."+ext);
    data.set("upload_preset", process.env.CLOUDINARY_UPLOAD_PRESET || "esutsphere");
    const res = await fetch(`https://api.cloudinary.com/v1_1/${name}/${resource}/upload`, {method:"POST",body:data});
    if (!res.ok) throw new HttpError(502,"Upload failed. Please try again.");
    const {secure_url:url,format,bytes} = await res.json();
    if (!url?.startsWith("https://")) throw new HttpError(502,"Upload unavailable.");
    return Response.json({url,format,bytes});
  } catch(error) { return failure(error); }
}

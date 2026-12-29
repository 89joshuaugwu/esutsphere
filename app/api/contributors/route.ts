import {getFirestore} from "firebase-admin/firestore";
import {adminApp,failure} from "@/lib/server/access";

export async function GET() {
  try {
    const profiles = await getFirestore(adminApp()).collection("users").orderBy("points","desc").limit(40).select("approvalStatus","displayName","username","points","department").get();
    const contributors = profiles.docs.flatMap(d=>{
      const {approvalStatus,displayName,username,points,department} = d.data();
      if (approvalStatus!=="approved" || !/^[a-z0-9_]{3,20}$/i.test(username) || typeof points !== "number" || typeof displayName!=="string") return [];
      return [{displayName,username,points,department:String(department || "")}];
    });
    return Response.json(contributors.slice(0,10));
  } catch(err) {return failure(err);}
}

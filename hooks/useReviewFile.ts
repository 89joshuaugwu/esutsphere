"use client";
import {useEffect,useState} from "react";
import { accountFetch } from "@/lib/api-client";
import type { User } from "@/types";

export function useReviewFile(target:User|null) {
  const [result,setResult] = useState<{uid:string; url:string}>();
  const uid = target?.uid;
  const source = target?.admissionLetterUrl;
  useEffect(()=>{
    if (!uid || !source?.startsWith("private:")) return;
    const abort = new AbortController();
    let url: string | undefined;
    accountFetch(`/api/verification?uid=${encodeURIComponent(uid)}`,{signal:abort.signal})
      .then(async response=>{
        if (!response.ok) throw new Error("Unavailable");
        const blob = await response.blob();
        if (abort.signal.aborted) return;
        url = URL.createObjectURL(blob);
        setResult({uid,url});
      }).catch(()=>{if (!abort.signal.aborted) setResult({uid,url:""});});
    return ()=>{abort.abort(); if(url) URL.revokeObjectURL(url);};
  },[uid,source]);
  if (!uid || !source) return undefined;
  if (source.startsWith("private:")) return result?.uid === uid ? result.url : undefined;
  // Support existing submissions without accepting arbitrary iframe destinations.
  return /^https:\/\/res\.cloudinary\.com\//.test(source) ? source : "";
}

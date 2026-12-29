"use client";
import Link from "next/link";

export default function GlobalError({reset}:{error:Error & {digest?:string};reset:()=>void}) {
  return <html lang="en">
    <body style={{background:"#111123",color:"#fcfcff",display:"grid",placeItems:"center",fontFamily:"system-ui,sans-serif",minHeight:"100svh",margin:0}}>
      <main role="alert" style={{maxWidth:450,textAlign:"center",padding:28}}>
        <strong style={{color:"#aca6ff"}}>AcadeSphere</strong>
        <h1>We couldn’t load this page</h1>
        <p style={{color:"#c0bed4",lineHeight:1.6}}>Check your connection and try again. If this keeps happening, please contact campus support.</p>
        <button type="button" onClick={reset} style={{background:"#5b52f2",color:"white",border:0,borderRadius:36,padding:"14px 24px",font:"inherit",cursor:"pointer"}}>Try again</button>
        <Link href="/" style={{color:"inherit",marginLeft:24}}>Go home</Link>
      </main>
    </body>
  </html>;
}

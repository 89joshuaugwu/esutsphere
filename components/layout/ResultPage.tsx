import Link from "next/link";
import Logo from "@/components/ui/Logo";
import { ThemeButton } from "@/hooks/useTheme";

export default function ResultPage({code, title, text}:{ code:string; title:string; text:string }) {
  return <div className="wrap min-h-screen flex flex-col">
    <header className="flex justify-between items-center py-6"><Logo href="/"/><ThemeButton/></header>
    <main className="m-auto flex flex-col items-center gap-5 max-w-lg text-center pb-16">
      <span className="text-[clamp(5rem,15vw,9rem)] leading-none font-bold tracking-tighter text-brand-light">{code}</span>
      <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
      <p className="text-text-muted">{text}</p>
      <div className="flex flex-wrap justify-center items-center gap-6">
        <Link href="/" className="action primary">Go home</Link>
        <Link className="text-action" href={code === "403" ? "/contact" : "/library"}>{code === "403" ? "Contact us" : "Browse library"}</Link>
      </div>
    </main>
  </div>;
}

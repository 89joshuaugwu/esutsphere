import Link from "next/link";
import Image from "next/image";

type LogoProps = {
  size?: "sm" | "md" | "lg" | "hero";
  variant?: "full" | "stacked" | "icon-only" | "text-only" | "compact";
  href?: string;
  className?: string;
};
export default function Logo({size = "md", variant = "full", href, className = ""}: LogoProps) {
  const height = { sm: 28, md: 36, lg: 44, hero: 64 }[size];
  const icon = variant === "icon-only";
  const base = icon ? "symbol" : variant === "stacked" ? "stacked" : "horizontal";
  const width = icon ? height : Math.round(height * 5.21);
  const logo = variant === "text-only" ? <strong>Acade<span className="text-brand-light">Sphere</span></strong> :
    <span className="sphere-logo" style={{width}}>{(["light", "dark"] as const).map(mode =>
      <Image key={mode} className={`on-${mode}`} src={`/brand/${base}-${mode}.svg`}
        width={width} height={base === "stacked" ? Math.round(width * 230 / 404) : height}
        unoptimized loading="eager" alt="AcadeSphere" />
    )}</span>;
  return href ? <Link aria-label="AcadeSphere home" href={href} className={`brand-link ${className}`}>{logo}</Link> :
    <span className={`brand-link ${className}`}>{logo}</span>;
}

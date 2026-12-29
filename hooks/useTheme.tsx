"use client";
import { createContext, useContext, useEffect, useCallback, useState } from "react";
import { Moon, Sun } from "lucide-react";

export type Theme = "dark" | "light" | "system";
type Choice = { theme: Theme; resolvedTheme: Exclude<Theme, "system">; setTheme: (theme: Theme) => void };
const ThemeContext = createContext<Choice>({ theme: "system", resolvedTheme: "light", setTheme: () => {} });
export const useTheme = () => useContext(ThemeContext);

function readTheme(): Theme {
  try {
    const t = localStorage.getItem("sphere-theme") || localStorage.getItem("esut-theme");
    if (t === "light" || t === "dark") return t;
  } catch { /* Private browsing may disable storage. */ }
  return "system";
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [choice, setChoice] = useState<Pick<Choice, "theme" | "resolvedTheme">>({ theme: "system", resolvedTheme: "light" });
  const apply = useCallback((theme: Theme) => {
    const resolvedTheme = theme === "system" ? (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light") : theme;
    document.documentElement.dataset.theme = resolvedTheme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", resolvedTheme === "dark" ? "#101020" : "#FCFCFF");
    setChoice({ theme, resolvedTheme });
  }, []);
  useEffect(() => {
    const media = matchMedia("(prefers-color-scheme: dark)");
    const sync = () => apply(readTheme());
    sync();
    media.addEventListener("change", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("storage", sync);
      media.removeEventListener("change", sync);
    };
  }, [apply]);
  function setTheme(theme: Theme) {
    try { localStorage.setItem("sphere-theme", theme); } catch { /* Still apply in this tab. */ }
    apply(theme);
  }
  return <ThemeContext.Provider value={{...choice, setTheme}}>{children}</ThemeContext.Provider>;
}

export function ThemeButton() {
  const { resolvedTheme, setTheme } = useTheme();
  const other = resolvedTheme === "dark" ? "light" : "dark";
  return <button type="button" onClick={() => setTheme(other)} className="theme-key" aria-label={`Switch to ${other} mode`} title={`Switch to ${other} mode`}>
    <Sun className="sun" size={20} /><Moon className="moon" size={20} />
  </button>;
}

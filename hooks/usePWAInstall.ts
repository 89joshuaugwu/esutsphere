import { useState, useEffect } from "react";

interface InstallEvent extends Event {
  prompt():Promise<void>;
  userChoice:Promise<{outcome:"accepted"|"dismissed"}>;
}

export function usePWAInstall() {
  const [prompt, setPrompt] = useState<InstallEvent | null>(null);
  useEffect(() => {
    if (window.matchMedia("(display-mode: standalone)").matches) return;
    function offer(event:Event) {
      event.preventDefault();
      setPrompt(event as InstallEvent);
    }
    const installed = () => setPrompt(null);
    window.addEventListener("beforeinstallprompt", offer);
    window.addEventListener("appinstalled", installed);
    return () => {
      window.removeEventListener("beforeinstallprompt", offer);
      window.removeEventListener("appinstalled", installed);
    };
  }, []);

  async function installApp() {
    if (!prompt) return false;
    try {
      await prompt.prompt();
      return (await prompt.userChoice).outcome === "accepted";
    } finally {setPrompt(null);}
  }
  return {isInstallable:!!prompt, installApp};
}

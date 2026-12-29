import Logo from "@/components/ui/Logo";
import { ThemeButton } from "@/hooks/useTheme";
import { Check } from "lucide-react";

const steps = ["Academic details", "Create your profile", "Verify your identity"];
const art = ["library", "chat", "explore"];
export default function SetupStep({ step, children }: { step: number; children: React.ReactNode }) {
  return (
    <main className="setup-page">
      <header>
        <Logo href="/" size="sm" />
        <ThemeButton />
      </header>
      <div className="setup-grid">
        <aside>
          <img alt="" width="138" height="138" src={`/images/${art[step - 1]}.webp`} />
          <h2>Join your campus</h2>
          <ol>
            {steps.map((label, i) => (
              <li key={label} data-done={step > i + 1} aria-current={step === i + 1 ? "step" : undefined}>
                <span>{i + 1 < step ? <Check size={16} /> : i + 1}</span>
                {label}
              </li>
            ))}
          </ol>
        </aside>
        <section className="ws-box">
          <strong>Step {step} of 3</strong>
          <h1>{steps[step - 1]}</h1>
          {children}
        </section>
      </div>
    </main>
  );
}

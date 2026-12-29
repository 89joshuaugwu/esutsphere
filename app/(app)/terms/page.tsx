import PolicyPage from "@/components/layout/PolicyPage";
import { BookOpen, UserCheck, ShieldAlert, Sparkles } from "lucide-react";
export default function Page() {
  return (
    <PolicyPage
      title="Terms of service"
      updated="20 May 2026"
      sections={[
        {
          icon: UserCheck,
          heading: "Registration & Eligibility",
          body: "You must be a current Enugu State University of Science and Technology student or academic staff to sign up. Every user must undergo student portal document verification. Providing false credentials will result in immediate suspension and administrative blacklisting.",
        },
        {
          icon: BookOpen,
          heading: "Academic Integrity & Material Upload",
          body: "You are responsible for any study guide, textbook, slide, notes, or project you upload. Plagiarized or copyright-infringing content is strictly prohibited. Materials uploaded must support and align with academic learning.",
        },
        {
          icon: ShieldAlert,
          heading: "Code of Conduct",
          body: "Harassment, spamming, discrimination, academic fraud, or sharing of non-campus malicious links is strictly prohibited. We maintain a zero-tolerance policy against cyberbullying.",
        },
        {
          icon: Sparkles,
          heading: "Service Availability",
          body: "We reserve the right to perform system upgrades, maintenance, and modify or terminate features of AcadeSphere to ensure a high-quality academic environment.",
        },
      ]}
    />
  );
}

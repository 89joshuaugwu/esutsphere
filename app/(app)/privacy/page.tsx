import PolicyPage from "@/components/layout/PolicyPage";
import { ShieldAlert, Eye, Lock, Globe } from "lucide-react";
export default function Page() {
  return (
    <PolicyPage
      title="Privacy policy"
      updated="29 December 2026"
      sections={[
        {
          icon: Eye,
          heading: "Information We Collect",
          body: "We collect your ESUT student portal verification files (verification document, matriculation/JAMB registration number, department, level) to verify your student or staff status. We also collect basic profile info like username, email address, bio, and any academic resources, blogs, and posts you submit.",
        },
        {
          icon: Globe,
          heading: "How We Use Your Information",
          body: "We use your info solely to manage student authentication, restrict access to verified students, compile the resource library index, manage class notifications, and personalize your experience on the academic feed. We do not sell or monetize your data.",
        },
        {
          icon: Lock,
          heading: "Data Protection and Security",
          body: "New verification files are sent to Firebase Storage for review by platform or assigned class administrators. Earlier applications may have files in Cloudinary. Shared materials and profile images use Cloudinary. Saved revision guides use storage on your device. Contact us if you need help removing your information.",
        },
        {
          icon: ShieldAlert,
          heading: "Cookies & Tracking",
          body: "Your browser stores your sign-in session, theme preference, saved guide list and any article draft you save. Notifications use a device token. On shared devices, remove local drafts, sign out and clear site data when you finish.",
        },
      ]}
    />
  );
}

"use client";
import { Scale, BookOpen, AlertCircle, ShieldAlert } from "lucide-react";

export default function TermsPage() {
  return (
    <div className="max-w-[800px] mx-auto px-4 py-8 md:py-12 space-y-10" style={{ animation: "card-enter 0.5s ease both" }}>
      {/* Header */}
      <div className="border-b border-white/[0.08] pb-6 space-y-2">
        <h1 className="font-display text-[32px] md:text-[40px] text-text-primary leading-tight">
          Terms of Service
        </h1>
        <p className="text-xs text-text-disabled uppercase font-bold tracking-wider">
          Last Updated: May 20, 2026
        </p>
      </div>

      {/* Intro */}
      <p className="text-[14.5px] text-text-secondary leading-relaxed">
        Welcome to ESUTSphere. By accessing or using our platform, website, apps, and services, you agree to be bound by these Terms of Service. If you do not agree to all of these terms, please do not use the services.
      </p>

      {/* Key points box */}
      <div className="bg-bg-surface-2 border border-white/[0.08] rounded-2xl p-5 md:p-6 space-y-4">
        <h3 className="text-[15px] font-bold text-text-primary flex items-center gap-2">
          <Scale className="w-4 h-4 text-brand-light" /> Quick Summary of Your Obligations:
        </h3>
        <ul className="space-y-2.5 text-xs md:text-sm text-text-muted list-disc list-inside">
          <li>You must use your real identity and be affiliated with ESUT to register.</li>
          <li>Do not share materials that violate academic integrity (e.g., live exam papers).</li>
          <li>Maintain absolute respect when commenting, reacting, or blogging. harassment is strictly banned.</li>
          <li>Keep your login credentials secure. You are responsible for all actions taken under your account.</li>
        </ul>
      </div>

      {/* Terms sections */}
      <div className="space-y-6 text-sm text-text-secondary leading-relaxed">
        <section className="space-y-2">
          <h2 className="text-base font-bold text-text-primary">1. Eligibility & Registration</h2>
          <p>
            To use ESUTSphere, you must be a verified student, alumnus, or academic staff member of Enugu State University of Science and Technology. During registration, you agree to provide complete, accurate information and undergo our mandatory administrative verification phase.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-text-primary">2. User Content & Conduct</h2>
          <p>
            You retain ownership of any text, images, notes, or files you publish. However, by uploading content to our public library or feeds, you grant ESUTSphere a non-exclusive, royalty-free license to display and distribute it within the platform.
          </p>
          <p>
            You agree not to post content that is defamatory, offensive, breaches intellectual property rules, or constitutes academic malpractice. Super admins and class admins reserve the right to delete content or suspend accounts that violate these codes.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-text-primary">3. Intellectual Property Rights</h2>
          <p>
            The software design, features, logo mark, and assets of ESUTSphere are owned by the developers. You may not copy, reverse engineer, or scrape components of our platform without prior written consent.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-text-primary">4. Liability & Warranties</h2>
          <p>
            The platform is provided "as is" and "as available". We do not guarantee uninterrupted access or that all community-submitted study files are completely accurate. Use study materials at your own discretion.
          </p>
        </section>
      </div>
    </div>
  );
}

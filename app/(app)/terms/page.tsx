"use client";

import Footer from "@/components/landing/Footer";
import { BookOpen, UserCheck, ShieldAlert, Sparkles } from "lucide-react";

export default function TermsPage() {
  return (
    <div className="flex flex-col min-h-screen">
      {/* ── Header ─────────────────────────────────────────── */}
      <section className="relative overflow-hidden py-16 sm:py-20 border-b border-white/[0.06]">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[300px] h-[300px] bg-cyan/10 rounded-full blur-[40px] pointer-events-none" />
        <div className="max-w-[800px] mx-auto text-center px-4 relative z-10">
          <h1 className="font-display text-[32px] sm:text-[46px] text-text-primary leading-tight mb-4">
            Terms of Service
          </h1>
          <p className="text-sm text-text-muted">Last Updated: May 20, 2026</p>
        </div>
      </section>

      {/* ── Content ────────────────────────────────────────── */}
      <section className="py-16 max-w-[760px] mx-auto px-5 w-full text-text-secondary leading-[26px]">
        <p className="text-base mb-8">
          By accessing and using AcadeSphere, you agree to comply with and be bound by the following terms. Please read them carefully.
        </p>

        <div className="space-y-10">
          <div>
            <h2 className="text-[20px] font-bold text-text-primary mb-3 flex items-center gap-2">
              <UserCheck className="w-5 h-5 text-brand-light" /> 1. Registration & Eligibility
            </h2>
            <p className="text-sm">
              You must be a current Enugu State University of Science and Technology student or academic staff to sign up. Every user must undergo student portal document verification. Providing false credentials will result in immediate suspension and administrative blacklisting.
            </p>
          </div>

          <div>
            <h2 className="text-[20px] font-bold text-text-primary mb-3 flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-cyan" /> 2. Academic Integrity & Material Upload
            </h2>
            <p className="text-sm">
              You are responsible for any study guide, textbook, slide, notes, or project you upload. Plagiarized or copyright-infringing content is strictly prohibited. Materials uploaded must support and align with academic learning.
            </p>
          </div>

          <div>
            <h2 className="text-[20px] font-bold text-text-primary mb-3 flex items-center gap-2">
              <ShieldAlert className="w-5 h-5 text-warning" /> 3. Code of Conduct
            </h2>
            <p className="text-sm">
              Harassment, spamming, discrimination, academic fraud, or sharing of non-campus malicious links is strictly prohibited. We maintain a zero-tolerance policy against cyberbullying.
            </p>
          </div>

          <div>
            <h2 className="text-[20px] font-bold text-text-primary mb-3 flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-success" /> 4. Service Availability
            </h2>
            <p className="text-sm">
              We reserve the right to perform system upgrades, maintenance, and modify or terminate features of AcadeSphere to ensure a high-quality academic environment.
            </p>
          </div>
        </div>
      </section>

      {/* ── Footer ─────────────────────────────────────────── */}
      <div className="mt-auto">
        <Footer />
      </div>
    </div>
  );
}

"use client";

import Footer from "@/components/landing/Footer";
import { ShieldAlert, Eye, Lock, Globe } from "lucide-react";

export default function PrivacyPage() {
  return (
    <div className="flex flex-col min-h-screen">
      {/* ── Header ─────────────────────────────────────────── */}
      <section className="relative overflow-hidden py-16 sm:py-20 border-b border-white/[0.06]">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[300px] h-[300px] bg-brand/10 rounded-full blur-[40px] pointer-events-none" />
        <div className="max-w-[800px] mx-auto text-center px-4 relative z-10">
          <h1 className="font-display text-[32px] sm:text-[46px] text-text-primary leading-tight mb-4">
            Privacy Policy
          </h1>
          <p className="text-sm text-text-muted">Last Updated: May 20, 2026</p>
        </div>
      </section>

      {/* ── Content ────────────────────────────────────────── */}
      <section className="py-16 max-w-[760px] mx-auto px-5 w-full text-text-secondary leading-[26px]">
        <p className="text-base mb-8">
          Welcome to ESUTSphere. We take your privacy very seriously. This policy describes how we collect, store, process, and protect your information when you use our platform.
        </p>

        <div className="space-y-10">
          <div>
            <h2 className="text-[20px] font-bold text-text-primary mb-3 flex items-center gap-2">
              <Eye className="w-5 h-5 text-brand-light" /> 1. Information We Collect
            </h2>
            <p className="text-sm">
              We collect your ESUT student portal verification files (verification document, matriculation/JAMB registration number, department, level) to verify your student status. We also collect basic profile info like username, email address, bio, and any academic resources, blogs, and posts you submit.
            </p>
          </div>

          <div>
            <h2 className="text-[20px] font-bold text-text-primary mb-3 flex items-center gap-2">
              <Globe className="w-5 h-5 text-cyan" /> 2. How We Use Your Information
            </h2>
            <p className="text-sm">
              We use your info solely to manage student authentication, restrict access to verified students, compile the resource library index, manage class notifications, and personalize your experience on the academic feed. We do not sell or monetize your data.
            </p>
          </div>

          <div>
            <h2 className="text-[20px] font-bold text-text-primary mb-3 flex items-center gap-2">
              <Lock className="w-5 h-5 text-warning" /> 3. Data Protection and Security
            </h2>
            <p className="text-sm">
              All student verification documents are protected by strict backend rules and are only accessible by verified platform Administrators for approval processing. We use industry-standard Firebase security mechanisms to prevent unauthorized access.
            </p>
          </div>

          <div>
            <h2 className="text-[20px] font-bold text-text-primary mb-3 flex items-center gap-2">
              <ShieldAlert className="w-5 h-5 text-error" /> 4. Cookies & Tracking
            </h2>
            <p className="text-sm">
              We use browser local storage and secure session cookies only to keep you logged in and preserve your light/dark mode preference.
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

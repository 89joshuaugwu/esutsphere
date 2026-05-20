"use client";
import { Shield, Eye, Lock, Globe } from "lucide-react";

export default function PrivacyPage() {
  return (
    <div className="max-w-[800px] mx-auto px-4 py-8 md:py-12 space-y-10" style={{ animation: "card-enter 0.5s ease both" }}>
      {/* Header */}
      <div className="border-b border-white/[0.08] pb-6 space-y-2">
        <h1 className="font-display text-[32px] md:text-[40px] text-text-primary leading-tight">
          Privacy Policy
        </h1>
        <p className="text-xs text-text-disabled uppercase font-bold tracking-wider">
          Last Updated: May 20, 2026
        </p>
      </div>

      {/* Intro */}
      <p className="text-[14.5px] text-text-secondary leading-relaxed">
        At ESUTSphere, we take your trust and privacy extremely seriously. This Privacy Policy details exactly how we collect, protect, process, and respect your personal information when you use our educational social network.
      </p>

      {/* Grid Features */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        {[
          { icon: Eye, title: "Transparency", desc: "No hidden tracking or dark-patterns. You possess absolute control over your visibility states." },
          { icon: Lock, title: "Verification Safety", desc: "Student letters and documents uploaded for account validation are permanently deleted post-moderation." },
          { icon: Shield, title: "Zero Ads", desc: "We never monetize or lease your profiles, logs, or feed activities to third-party advertisers." },
        ].map((item, idx) => (
          <div key={idx} className="bg-white/[0.02] border border-white/[0.06] rounded-xl p-4 space-y-2.5">
            <div className="w-8 h-8 rounded-lg bg-brand/10 text-brand-light flex items-center justify-center">
              <item.icon className="w-4 h-4" />
            </div>
            <h3 className="text-sm font-bold text-text-primary">{item.title}</h3>
            <p className="text-xs text-text-muted leading-relaxed">{item.desc}</p>
          </div>
        ))}
      </div>

      {/* Main Text Content */}
      <div className="space-y-6 text-sm text-text-secondary leading-relaxed">
        <section className="space-y-2">
          <h2 className="text-base font-bold text-text-primary">1. Information We Collect</h2>
          <p>
            When registering, we collect your full name, institutional email address (e.g., student@esut.edu.ng), academic department, level, and password credentials. Optionally, you can supply profile pictures and social media links.
          </p>
          <p>
            For validation purposes, we securely collect verification documents (such as admission letters or student IDs). Once an admin confirms or declines verification, these documents are promptly deleted.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-text-primary">2. How We Use Your Data</h2>
          <p>
            We process your information to maintain a clean academic directory, display posts inside custom class feeds, customize notifications, and route platform security updates. Your specific level and department are used strictly to curate the appropriate study guides.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-text-primary">3. Data Sharing & Security</h2>
          <p>
            ESUTSphere implements multi-layered encryption protocols alongside Firebase security guidelines to safeguard your data assets. We never sell, lease, or distribute your account info. Academic documents uploaded to the public library are attributed exclusively to your custom username.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-text-primary">4. Your Rights & Options</h2>
          <p>
            You retain absolute command over your profile. You may modify your notifications preference configuration, edit biography fields, or delete your entire profile and its connected assets by filing an account termination request directly inside the Site Help form.
          </p>
        </section>
      </div>
    </div>
  );
}

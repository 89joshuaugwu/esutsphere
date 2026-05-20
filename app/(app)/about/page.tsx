"use client";

import Link from "next/link";
import { BookOpen, Sparkles, Shield, Users, Mail, Phone, MapPin, Globe } from "lucide-react";
import Footer from "@/components/landing/Footer";

export default function AboutPage() {
  return (
    <div className="flex flex-col min-h-screen">
      {/* ── Hero Section ───────────────────────────────────── */}
      <section className="relative overflow-hidden py-16 sm:py-24 border-b border-white/[0.06]">
        {/* Decorative background orbs */}
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-[400px] h-[400px] rounded-full bg-[radial-gradient(circle,rgba(124,58,237,0.15)_0%,transparent_70%)] blur-[50px] pointer-events-none" />
        <div className="absolute -bottom-20 -left-20 w-[300px] h-[300px] rounded-full bg-[radial-gradient(circle,rgba(6,182,212,0.1)_0%,transparent_70%)] blur-[40px] pointer-events-none" />

        <div className="max-w-[800px] mx-auto text-center px-4 relative z-10">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-brand/10 border border-brand/20 text-brand-light text-xs font-semibold uppercase tracking-wider mb-6 animate-in fade-in slide-in-from-top-4 duration-300">
            <Sparkles className="w-3.5 h-3.5" /> About ESUTSphere
          </div>
          <h1 className="font-display text-[36px] sm:text-[52px] text-text-primary leading-[1.1] mb-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
            The exclusive academic social network for ESUT
          </h1>
          <p className="text-base sm:text-lg text-text-secondary leading-relaxed max-w-[640px] mx-auto animate-in fade-in slide-in-from-bottom-6 duration-700">
            Connecting Enugu State University of Science and Technology students to study materials, past questions, and peer collaborations in a modern and beautiful digital hub.
          </p>
        </div>
      </section>

      {/* ── Pillars / Features Grid ─────────────────────────── */}
      <section className="py-16 max-w-[1000px] mx-auto px-5">
        <h2 className="text-center font-display text-[28px] sm:text-[36px] text-text-primary mb-12">
          Designed exclusively for excellence
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-white/[0.02] border border-white/[0.05] rounded-2xl p-6 hover:border-brand/40 transition-all group">
            <div className="w-12 h-12 rounded-xl bg-brand/10 border border-brand/20 flex items-center justify-center text-brand-light mb-5 group-hover:scale-110 transition-transform">
              <BookOpen className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-text-primary mb-2.5">Resource Sharing</h3>
            <p className="text-sm text-text-secondary leading-[22px]">
              Access standard university lectures notes, semester-wise past questions, and project templates contributed by top-performing students.
            </p>
          </div>

          <div className="bg-white/[0.02] border border-white/[0.05] rounded-2xl p-6 hover:border-cyan/40 transition-all group">
            <div className="w-12 h-12 rounded-xl bg-cyan/10 border border-cyan/20 flex items-center justify-center text-cyan-light mb-5 group-hover:scale-110 transition-transform">
              <Users className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-text-primary mb-2.5">Community & Class Feed</h3>
            <p className="text-sm text-text-secondary leading-[22px]">
              Stay in the loop with department-specific updates, trending tags, and immediate announcements managed by certified Class Administrators.
            </p>
          </div>

          <div className="bg-white/[0.02] border border-white/[0.05] rounded-2xl p-6 hover:border-warning/40 transition-all group">
            <div className="w-12 h-12 rounded-xl bg-warning/10 border border-warning/20 flex items-center justify-center text-warning mb-5 group-hover:scale-110 transition-transform">
              <Shield className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-text-primary mb-2.5">Verified Safe Space</h3>
            <p className="text-sm text-text-secondary leading-[22px]">
              Every single account must submit a valid student portal verification file, ensuring that the platform is 100% exclusive to real ESUT students.
            </p>
          </div>
        </div>
      </section>

      {/* ── Mission Statement ──────────────────────────────── */}
      <section className="bg-white/[0.01] border-y border-white/[0.05] py-20 px-5">
        <div className="max-w-[720px] mx-auto text-center">
          <h2 className="font-display text-[28px] sm:text-[36px] text-text-primary mb-6">Our Mission</h2>
          <p className="text-base sm:text-[17px] text-text-secondary leading-[30px] font-medium">
            &ldquo;To democratize academic information and resource accessibility inside ESUT. We believe that peer learning and collaborative academic sharing are the fastest paths to excellence, and we provide a stunning, zero-noise digital campus that enables students to achieve their full potential.&rdquo;
          </p>
          <div className="w-12 h-[2px] bg-brand mx-auto mt-8" />
        </div>
      </section>

      {/* ── Footer ─────────────────────────────────────────── */}
      <div className="mt-auto">
        <Footer />
      </div>
    </div>
  );
}

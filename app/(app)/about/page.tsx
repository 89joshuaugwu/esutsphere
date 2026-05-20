"use client";
import { useState } from "react";
import { Mail, Phone, MapPin, Send, MessageSquare, Shield, Users, BookOpen, Clock } from "lucide-react";
import toast from "react-hot-toast";

export default function AboutPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !email || !message) {
      toast.error("Please fill in all required fields.");
      return;
    }

    setIsSubmitting(true);
    try {
      // Simulate contact submission
      await new Promise(resolve => setTimeout(resolve, 1200));
      toast.success("Thank you! Your message has been received. 🚀");
      setName("");
      setEmail("");
      setSubject("");
      setMessage("");
    } catch (err) {
      toast.error("Failed to send message. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-[1000px] mx-auto px-4 py-8 md:py-12 space-y-16" style={{ animation: "card-enter 0.5s ease both" }}>
      {/* ── Header ─────────────────────────────────────────── */}
      <div className="text-center space-y-4">
        <h1 className="font-display text-[clamp(32px,5vw,52px)] text-text-primary leading-tight">
          About{" "}
          <span className="bg-[linear-gradient(135deg,#7C3AED,#06B6D4)] bg-clip-text text-transparent">
            ESUTSphere
          </span>
        </h1>
        <p className="text-[15px] md:text-[17px] text-text-secondary max-w-[620px] mx-auto leading-relaxed">
          The unified digital space for Enugu State University of Science and Technology. Bridge the gap between learning, social life, and peer collaboration.
        </p>
      </div>

      {/* ── Pillars ────────────────────────────────────────── */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {[
          {
            icon: BookOpen,
            title: "Academic Excellence",
            desc: "Access notes, textbooks, project guides, past questions, and key academic summaries curated for your specific level and department.",
            color: "text-cyan bg-cyan/10 border-cyan/20",
          },
          {
            icon: Users,
            title: "Vibrant Community",
            desc: "Discuss coursework, campus activities, share achievements, and participate in lively class updates with your peers.",
            color: "text-brand-light bg-brand/10 border-brand/20",
          },
          {
            icon: Shield,
            title: "Safe & Verified Space",
            desc: "Designed exclusively for verified ESUT community members with strict role checking to keep the atmosphere healthy and useful.",
            color: "text-success bg-success/10 border-success/20",
          },
        ].map((p, i) => (
          <div
            key={i}
            className="bg-white/[0.04] border border-white/[0.08] rounded-2xl p-6 flex flex-col gap-4 hover:border-brand/40 hover:-translate-y-1 transition-all duration-200"
          >
            <div className={`w-12 h-12 rounded-xl flex items-center justify-center border ${p.color}`}>
              <p.icon className="w-5 h-5" />
            </div>
            <h3 className="text-[17px] font-bold text-text-primary">{p.title}</h3>
            <p className="text-sm text-text-muted leading-relaxed">{p.desc}</p>
          </div>
        ))}
      </div>

      {/* ── Story / Detail ─────────────────────────────────── */}
      <div className="bg-bg-surface-2 border border-white/[0.08] rounded-2xl p-6 md:p-8 grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
        <div className="space-y-4">
          <h2 className="font-display text-[26px] md:text-[32px] text-text-primary leading-tight">
            Our Vision & Mission
          </h2>
          <p className="text-[14px] md:text-[15px] text-text-secondary leading-relaxed">
            Founded in 2026, ESUTSphere was created with a clear objective: to dissolve academic friction and isolation. We recognized that students spent hours searching for verified syllabus materials, or struggled to build relationships outside their instant friend circles.
          </p>
          <p className="text-[14px] md:text-[15px] text-text-secondary leading-relaxed">
            By building a localized network that aggregates top past questions, active chat feeds, and structured blogs, we provide an intuitive dashboard to accelerate your entire campus experience.
          </p>
        </div>
        <div className="grid grid-cols-2 gap-4">
          {[
            { label: "Daily Active Users", value: "3,200+" },
            { label: "Documents Shared", value: "1,500+" },
            { label: "Verified Lecturers", value: "120+" },
            { label: "Instant Help Rate", value: "98%" },
          ].map(s => (
            <div key={s.label} className="bg-white/[0.03] border border-white/[0.06] rounded-xl p-4 text-center">
              <span className="font-display text-[26px] bg-[linear-gradient(135deg,#A855F7,#06B6D4)] bg-clip-text text-transparent block mb-1">
                {s.value}
              </span>
              <span className="text-[11px] font-semibold text-text-muted uppercase tracking-wide">{s.label}</span>
            </div>
          ))}
        </div>
      </div>

      {/* ── Contact Section ────────────────────────────────── */}
      <div id="contact" className="grid grid-cols-1 md:grid-cols-[1.2fr_1.8fr] gap-8 pt-8 border-t border-white/[0.06]">
        {/* Info Column */}
        <div className="space-y-6">
          <div>
            <h2 className="text-[22px] font-bold text-text-primary mb-2">Get in Touch</h2>
            <p className="text-sm text-text-muted leading-relaxed">
              Have questions, feedback, or need help verifying your account? Reach out to our support team directly. We are always ready to assist you.
            </p>
          </div>

          <div className="space-y-4">
            <div className="flex items-center gap-4 bg-white/[0.02] p-4 rounded-xl border border-white/[0.05]">
              <div className="w-10 h-10 rounded-lg bg-brand/10 flex items-center justify-center text-brand-light">
                <Mail className="w-4 h-4" />
              </div>
              <div>
                <p className="text-xs text-text-disabled uppercase font-bold tracking-wider">Email Address</p>
                <p className="text-[13px] font-semibold text-text-secondary">support@esutsphere.vercel.app</p>
              </div>
            </div>

            <div className="flex items-center gap-4 bg-white/[0.02] p-4 rounded-xl border border-white/[0.05]">
              <div className="w-10 h-10 rounded-lg bg-cyan/10 flex items-center justify-center text-cyan">
                <MapPin className="w-4 h-4" />
              </div>
              <div>
                <p className="text-xs text-text-disabled uppercase font-bold tracking-wider">Campus Location</p>
                <p className="text-[13px] font-semibold text-text-secondary">ESUT Permanent Campus, Agbani</p>
              </div>
            </div>

            <div className="flex items-center gap-4 bg-white/[0.02] p-4 rounded-xl border border-white/[0.05]">
              <div className="w-10 h-10 rounded-lg bg-success/10 flex items-center justify-center text-success">
                <Phone className="w-4 h-4" />
              </div>
              <div>
                <p className="text-xs text-text-disabled uppercase font-bold tracking-wider">Support Line</p>
                <p className="text-[13px] font-semibold text-text-secondary">+234 (0) 800 3788 7437</p>
              </div>
            </div>
          </div>
        </div>

        {/* Form Column */}
        <div className="bg-bg-surface-2 border border-white/[0.08] rounded-2xl p-6 md:p-8">
          <h3 className="text-lg font-bold text-text-primary mb-4 flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-brand-light" /> Send us a Message
          </h3>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[12px] font-semibold text-text-secondary mb-1.5">Full Name *</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={e => setName(e.target.value)}
                  placeholder="John Doe"
                  className="w-full h-11 bg-white/[0.04] border border-white/10 rounded-xl px-4 text-text-primary text-sm focus:border-brand transition-all outline-hidden"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-text-secondary mb-1.5">Email Address *</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder="you@esut.edu.ng"
                  className="w-full h-11 bg-white/[0.04] border border-white/10 rounded-xl px-4 text-text-primary text-sm focus:border-brand transition-all outline-hidden"
                />
              </div>
            </div>

            <div>
              <label className="block text-[12px] font-semibold text-text-secondary mb-1.5">Subject</label>
              <input
                type="text"
                value={subject}
                onChange={e => setSubject(e.target.value)}
                placeholder="How can we help you?"
                className="w-full h-11 bg-white/[0.04] border border-white/10 rounded-xl px-4 text-text-primary text-sm focus:border-brand transition-all outline-hidden"
              />
            </div>

            <div>
              <label className="block text-[12px] font-semibold text-text-secondary mb-1.5">Message *</label>
              <textarea
                required
                rows={4}
                value={message}
                onChange={e => setMessage(e.target.value)}
                placeholder="Write your message here..."
                className="w-full bg-white/[0.04] border border-white/10 rounded-xl p-4 text-text-primary text-sm focus:border-brand transition-all resize-none outline-hidden"
              />
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full h-11 bg-[linear-gradient(135deg,#7C3AED,#A855F7)] text-white text-[13px] font-semibold rounded-xl flex items-center justify-center gap-2 hover:-translate-y-0.5 hover:shadow-[0_4px_16px_rgba(124,58,237,0.3)] transition-all disabled:opacity-50"
            >
              {isSubmitting ? (
                <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                <><Send className="w-3.5 h-3.5" /> Send Message</>
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

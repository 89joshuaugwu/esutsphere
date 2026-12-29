"use client";

import { useState, useEffect } from "react";
import { Mail, Phone, MapPin, Send, MessageSquare } from "lucide-react";
import Footer from "@/components/landing/Footer";
import toast from "react-hot-toast";
import { db,firebaseReady } from "@/lib/firebase";
import { doc, onSnapshot } from "firebase/firestore";

export default function ContactPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Dynamic database-connected contact state
  const [contactDetails, setContactDetails] = useState({
    email: "",
    phone: "",
    location: "Enugu State University of Science and Technology, Agbani Campus, Enugu State, Nigeria",

  });

  useEffect(() => {
    if (!firebaseReady) return;
    const unsub = onSnapshot(doc(db, "settings", "global"), (snap) => {
      if (snap.exists()) {
        const data = snap.data();
        setContactDetails({
          email: data.contactEmail || "",
          phone: data.contactPhone || "",
          location: data.contactLocation || "Enugu State University of Science and Technology, Agbani Campus, Enugu State, Nigeria",

        });
      }
    }, () => {});
    return () => unsub();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !email || !subject || !message) {
      toast.error("Please fill in all fields.");
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch("/api/send-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({template:"contact", name, email, subject, message}),
      });

      if (!response.ok) {
        const errData = await response.json();
        throw new Error(errData.error || "Failed to submit request.");
      }

      toast.success("Thank you! Your message has been sent successfully. We will get back to you shortly.");
      setName("");
      setEmail("");
      setSubject("");
      setMessage("");
    } catch (error: unknown) {
      console.error("Contact submit error:", error);
      toast.error(error instanceof Error ? error.message : "Something went wrong. Please try again later.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col min-h-screen">
      {/* ── Hero Section ───────────────────────────────────── */}
      <section className="relative overflow-hidden py-16 sm:py-24 border-b border-white/[0.06]">
        {/* Decorative background orbs */}
        <div className="absolute top-1/4 left-1/3 -translate-x-1/2 w-[350px] h-[350px] rounded-full bg-[radial-gradient(circle,rgba(15,153,150,0.12)_0%,transparent_70%)] blur-[40px] pointer-events-none" />
        <div className="absolute -bottom-20 -right-20 w-[400px] h-[400px] rounded-full bg-[radial-gradient(circle,rgba(91,82,242,0.12)_0%,transparent_70%)] blur-[50px] pointer-events-none" />

        <div className="max-w-[800px] mx-auto text-center px-4 relative z-10">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-cyan/10 border border-cyan/20 text-cyan-light text-xs font-semibold uppercase tracking-wider mb-6 animate-in fade-in slide-in-from-top-4 duration-300">
            <MessageSquare className="w-3.5 h-3.5" /> Support & Inquiry
          </div>
          <h1 className="font-display text-[36px] sm:text-[52px] text-text-primary leading-[1.1] mb-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
            Contact our team
          </h1>
          <p className="text-base sm:text-lg text-text-secondary leading-relaxed max-w-[600px] mx-auto animate-in fade-in slide-in-from-bottom-6 duration-700">
            Ask about access, report a problem or share feedback. Please leave out passwords, codes and identity documents.
          </p>
        </div>
      </section>

      {/* ── Contact Details + Form ─────────────────────────── */}
      <section className="py-16 max-w-[1080px] mx-auto px-5 w-full">
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_1.4fr] gap-12">
          
          {/* Left Column: Info Cards */}
          <div className="flex flex-col gap-6">
            <h2 className="text-xl font-bold text-text-primary mb-2">Campus support</h2>
            
            {contactDetails.email && <a
              href={`mailto:${contactDetails.email}`}
              className="bg-white/[0.02] border border-white/[0.05] rounded-2xl p-5 flex items-start gap-4 hover:border-brand/30 transition-all cursor-pointer group"
            >
              <div className="w-10 h-10 rounded-xl bg-brand/10 border border-brand/20 flex items-center justify-center text-brand-light shrink-0 group-hover:scale-110 transition-transform">
                <Mail className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-semibold text-text-primary mb-1">Email Support</h4>
                <p className="text-sm text-text-secondary group-hover:text-brand-light transition-colors">{contactDetails.email}</p>

              </div>
            </a>}

            {contactDetails.phone && <a
              href={`tel:${contactDetails.phone}`}
              className="bg-white/[0.02] border border-white/[0.05] rounded-2xl p-5 flex items-start gap-4 hover:border-cyan/30 transition-all cursor-pointer group"
            >
              <div className="w-10 h-10 rounded-xl bg-cyan/10 border border-cyan/20 flex items-center justify-center text-cyan-light shrink-0 group-hover:scale-110 transition-transform">
                <Phone className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-semibold text-text-primary mb-1">Phone Number</h4>
                <p className="text-sm text-text-secondary group-hover:text-cyan-light transition-colors">{contactDetails.phone}</p>

              </div>
            </a>}

            <div className="bg-white/[0.02] border border-white/[0.05] rounded-2xl p-5 flex items-start gap-4 hover:border-warning/30 transition-all">
              <div className="w-10 h-10 rounded-xl bg-warning/10 border border-warning/20 flex items-center justify-center text-warning shrink-0">
                <MapPin className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-semibold text-text-primary mb-1">Campus Location</h4>
                <p className="text-sm text-text-secondary leading-relaxed">
                  {contactDetails.location}
                </p>
              </div>
            </div>
          </div>

          {/* Right Column: Form Card */}
          <div className="bg-[rgba(22,22,42,0.4)] border border-white/[0.06] rounded-3xl p-6 sm:p-8 relative">
            <h2 className="text-xl font-bold text-text-primary mb-6">Send us a message</h2>
            <form onSubmit={handleSubmit} className="space-y-5">
              
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="contact-name" className="block text-xs font-semibold text-text-secondary mb-2 uppercase tracking-[0.5px]">Your Name</label>
                  <input
                    type="text"
                    required maxLength={100} id="contact-name" value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Your full name"
                    className="w-full h-11 bg-white/[0.04] border border-white/10 rounded-lg px-4 text-text-primary text-sm outline-hidden focus:border-brand focus:shadow-[0_0_0_3px_rgba(91,82,242,0.12)] transition-all placeholder:text-text-disabled"
                  />
                </div>
                <div>
                  <label htmlFor="contact-email" className="block text-xs font-semibold text-text-secondary mb-2 uppercase tracking-[0.5px]">Your Email</label>
                  <input
                    type="email"
                    required maxLength={254} id="contact-email" value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full h-11 bg-white/[0.04] border border-white/10 rounded-lg px-4 text-text-primary text-sm outline-hidden focus:border-brand focus:shadow-[0_0_0_3px_rgba(91,82,242,0.12)] transition-all placeholder:text-text-disabled"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="contact-subject" className="block text-xs font-semibold text-text-secondary mb-2 uppercase tracking-[0.5px]">Subject</label>
                <input
                  type="text"
                  required maxLength={150} id="contact-subject" value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="How can we help you?"
                  className="w-full h-11 bg-white/[0.04] border border-white/10 rounded-lg px-4 text-text-primary text-sm outline-hidden focus:border-brand focus:shadow-[0_0_0_3px_rgba(91,82,242,0.12)] transition-all placeholder:text-text-disabled"
                />
              </div>

              <div>
                <label htmlFor="contact-message" className="block text-xs font-semibold text-text-secondary mb-2 uppercase tracking-[0.5px]">Message</label>
                <textarea
                  required maxLength={4000} id="contact-message" value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  rows={5}
                  placeholder="Type your message here..."
                  className="w-full bg-white/[0.04] border border-white/10 rounded-lg p-4 text-text-primary text-sm outline-hidden focus:border-brand focus:shadow-[0_0_0_3px_rgba(91,82,242,0.12)] transition-all placeholder:text-text-disabled resize-none leading-relaxed"
                />
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full h-[48px] bg-[linear-gradient(135deg,#5B52F2,#7168F5)] text-white text-sm font-semibold rounded-xl flex items-center justify-center gap-2 shadow-[0_4px_16px_rgba(91,82,242,0.25)] hover:-translate-y-0.5 hover:shadow-[0_8px_24px_rgba(91,82,242,0.4)] transition-all duration-200 disabled:opacity-50 disabled:translate-y-0"
              >
                {isSubmitting ? (
                  <span className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                ) : (
                  <>
                    <Send className="w-4 h-4" /> Send Message
                  </>
                )}
              </button>

            </form>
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

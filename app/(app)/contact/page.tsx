"use client";

import { useState, useEffect } from "react";
import { Mail, Phone, MapPin, Send } from "lucide-react";
import Footer from "@/components/landing/Footer";
import toast from "react-hot-toast";
import { db, firebaseReady } from "@/lib/firebase";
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
    const unsub = onSnapshot(
      doc(db, "settings", "global"),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          setContactDetails({
            email: data.contactEmail || "",
            phone: data.contactPhone || "",
            location:
              data.contactLocation ||
              "Enugu State University of Science and Technology, Agbani Campus, Enugu State, Nigeria",
          });
        }
      },
      () => {},
    );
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
        body: JSON.stringify({ template: "contact", name, email, subject, message }),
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
    <>
      <div className="wrap support-grid">
        <section>
          <img width="103" height="103" alt="" src="/images/chat.webp" />
          <h1>How can we help?</h1>
          <p>
            Ask about your account, a study resource or a campus post. Leave passwords, login codes and
            identity documents out of your message.
          </p>
          {contactDetails.email && (
            <a href={`mailto:${contactDetails.email}`}>
              <Mail size={19} />
              {contactDetails.email}
            </a>
          )}
          {contactDetails.phone && (
            <a href={`tel:${contactDetails.phone}`}>
              <Phone size={19} />
              {contactDetails.phone}
            </a>
          )}
          <p className="support-address">
            <MapPin size={19} />
            {contactDetails.location}
          </p>
        </section>
        <form onSubmit={handleSubmit} className="ws-box">
          <h2>Contact campus support</h2>
          <label className="ws-field">
            Your name
            <input
              id="contact-name"
              required
              maxLength={100}
              autoComplete="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <label className="ws-field">
            Email address
            <input
              type="email"
              id="contact-email"
              required
              maxLength={254}
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          <label className="ws-field">
            Subject
            <input
              id="contact-subject"
              required
              maxLength={150}
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
            />
          </label>
          <label className="ws-field">
            Message
            <textarea
              id="contact-message"
              rows={5}
              required
              maxLength={4000}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
            />
          </label>
          <button disabled={isSubmitting} className="ws-btn">
            <Send size={17} />
            {isSubmitting ? "Sending…" : "Send message"}
          </button>
        </form>
      </div>
      <Footer />
    </>
  );
}

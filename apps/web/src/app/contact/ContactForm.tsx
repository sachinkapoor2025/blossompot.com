"use client";

import { useState } from "react";
import Link from "next/link";
import { site, whatsappChatUrl, whatsappLinkLabel } from "@/lib/site";
import { useSessionId } from "@/lib/session";
import { api } from "@/lib/api";
import { PhoneInput, buildPhoneValue } from "@/components/PhoneInput";
import { DEFAULT_COUNTRY_ISO } from "@/lib/country-codes";
import { marketingPageInlineLinks } from "@/lib/content/page-inline-links";
import { applyInlineLinks } from "@/lib/inline-links";
import { countryDisplayName, localizeCopyForCountry } from "@/lib/location-seo-urls";
import { useStorefrontCountryIso } from "@/lib/use-storefront-country";

export function ContactForm() {
  const sessionId = useSessionId();
  const deliveryIso = useStorefrontCountryIso() ?? "US";
  const deliveryName = countryDisplayName(deliveryIso);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [countryIso, setCountryIso] = useState(DEFAULT_COUNTRY_ISO);
  const [phoneLocal, setPhoneLocal] = useState("");
  const [message, setMessage] = useState("");
  const [callbackRequested, setCallbackRequested] = useState(false);
  const [callbackWindow, setCallbackWindow] = useState("anytime");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [submittedEmail, setSubmittedEmail] = useState("");
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const sid = sessionId;
      if (!sid) throw new Error("Session not ready");
      const phone = buildPhoneValue(countryIso, phoneLocal);
      if (phoneLocal.replace(/\D/g, "").length < 6) {
        throw new Error("Please enter a valid phone number");
      }

      await api("/leads", {
        method: "POST",
        sessionId: sid,
        body: JSON.stringify({
          sessionId: sid,
          name,
          email,
          phone,
          page: "/contact",
          source: "contact",
          metadata: {
            message,
            countryIso,
            callbackRequested: callbackRequested ? "yes" : "no",
            callbackWindow: callbackRequested ? callbackWindow : "",
          },
        }),
      });

      setSubmittedEmail(email);
      setSent(true);
      setName("");
      setEmail("");
      setCountryIso(DEFAULT_COUNTRY_ISO);
      setPhoneLocal("");
      setMessage("");
      setCallbackRequested(false);
      setCallbackWindow("anytime");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send message");
    } finally {
      setLoading(false);
    }
  };

  const contactLinks = marketingPageInlineLinks.contact;
  const usedHrefs = new Set<string>();
  const usedPhrases = new Set<string>();
  const linkOpts = { usedHrefs, usedPhrases, currentPath: "/contact" };

  return (
    <div className="site-container py-12">
      <h1 className="text-3xl font-bold text-primary mb-6">Contact Us</h1>
      <p className="text-slate-600 mb-8">
        Have questions about your {applyInlineLinks("order or delivery", contactLinks, linkOpts)} to {deliveryName}? Our team is here to help before, during, and after checkout.
      </p>
      {site.businessAddress ? (
        <p className="mb-6 text-sm text-slate-700">
          Business address: {site.businessAddress}
        </p>
      ) : null}
      <div className="grid md:grid-cols-3 gap-6 mb-10">
        <div className="border border-slate-200 rounded-xl p-6">
          <h2 className="font-bold text-primary mb-2">Email</h2>
          <a href={`mailto:${site.supportEmail}`} className="text-nav hover:underline">
            {site.supportEmail}
          </a>
        </div>
        {site.usPhone ? (
          <div className="border border-slate-200 rounded-xl p-6">
            <h2 className="font-bold text-primary mb-2">US phone</h2>
            <a href={`tel:${site.usPhone.replace(/[^\d+]/g, "")}`} className="text-nav hover:underline">
              {site.usPhone}
            </a>
          </div>
        ) : null}
        <div className="border border-slate-200 rounded-xl p-6">
          <h2 className="font-bold text-primary mb-2">WhatsApp</h2>
          <a
            href={whatsappChatUrl("Hi BlossomPot, I have a question about my order.")}
            target="_blank"
            rel="noopener noreferrer"
            className="text-nav hover:underline"
          >
            {whatsappLinkLabel()}
          </a>
        </div>
        <div className="border border-slate-200 rounded-xl p-6">
          <h2 className="font-bold text-primary mb-2">Delivery</h2>
          <p className="text-slate-600 text-sm">
            {applyInlineLinks(
              localizeCopyForCountry(
                "USA delivery. Timing depends on the recipient country. Choose next-day, within 3 days, or within 5 days at checkout.",
                deliveryIso
              ),
              contactLinks,
              linkOpts
            )}
          </p>
        </div>
      </div>

      {sent ? (
        <div className="border border-green-200 bg-green-50 rounded-xl p-6 text-green-800">
          <p className="font-semibold mb-2">Message sent!</p>
          <p className="text-sm">
            We&apos;ll get back to you at {submittedEmail} as soon as possible. A confirmation email has been sent to
            your inbox (check spam if you don&apos;t see it).
          </p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4 border border-slate-200 rounded-xl p-6 bg-slate-50">
          <div>
            <label className="block text-sm font-medium mb-1">Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full border border-slate-300 rounded-lg px-3 py-2"
              placeholder="Your name"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full border border-slate-300 rounded-lg px-3 py-2"
              placeholder="you@email.com"
              required
            />
          </div>
          <PhoneInput
            countryIso={countryIso}
            localNumber={phoneLocal}
            onCountryChange={setCountryIso}
            onLocalNumberChange={setPhoneLocal}
            required
            placeholder="98765 43210"
          />
          <label className="flex items-start gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={callbackRequested}
              onChange={(e) => setCallbackRequested(e.target.checked)}
              className="mt-1"
            />
            <span>Please call me back. A US phone number is welcome.</span>
          </label>
          {callbackRequested ? (
            <div>
              <label className="block text-sm font-medium mb-1">Best time to call</label>
              <select
                value={callbackWindow}
                onChange={(e) => setCallbackWindow(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              >
                <option value="anytime">Anytime</option>
                <option value="morning-et">Morning, US Eastern</option>
                <option value="afternoon-et">Afternoon, US Eastern</option>
                <option value="evening-et">Evening, US Eastern</option>
              </select>
            </div>
          ) : null}
          <div>
            <label className="block text-sm font-medium mb-1">Message</label>
            <textarea
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="w-full border border-slate-300 rounded-lg px-3 py-2"
              placeholder="How can we help?"
              required
            />
          </div>
          {error && <p className="text-red-500 text-sm">{error}</p>}
          <button type="submit" disabled={loading} className="btn-cart px-8 disabled:opacity-50">
            {loading ? "Sending..." : "Send Message"}
          </button>
          <p className="text-xs text-slate-500">
            For order tracking, use your confirmation email or visit{" "}
            <Link href="/account" className="text-nav hover:underline">
              My Account
            </Link>
            .
          </p>
        </form>
      )}
    </div>
  );
}

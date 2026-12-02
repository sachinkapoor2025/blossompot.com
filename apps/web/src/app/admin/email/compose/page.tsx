"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { useApiClient } from "@/lib/auth-context";
import { ensureStarterEmailTemplates } from "@/lib/ensure-starter-email-templates";
import {
  CHRISTMAS_CAMPAIGN_TEMPLATE_ID,
  CHRISTMAS_CAMPAIGN_EMPTY_WARNING,
  SES_TIMEZONES,
  christmasCampaignCanSend,
  type SeasonalCampaignCard,
  type SesCampaign,
  type SesTemplate,
} from "@blossompot/shared";
import { loadChristmasCampaignEmail } from "@/lib/christmas-campaign-email";

const DEFAULT_HTML =
  `<h1>Hello {{name}}</h1><p>A note from BlossomPot for {{company}}.</p><p><a href="https://www.blossompot.com/products">Shop Rakhi</a></p>`;

function ComposeInner() {
  const api = useApiClient();
  const router = useRouter();
  const search = useSearchParams();
  const editId = search.get("id");

  const [name, setName] = useState("");
  const [subject, setSubject] = useState("");
  const [senderName, setSenderName] = useState("BlossomPot");
  const [senderEmail, setSenderEmail] = useState("email@blossompot.com");
  const [replyTo, setReplyTo] = useState("email@blossompot.com");
  const [htmlBody, setHtmlBody] = useState(DEFAULT_HTML);
  const [templateId, setTemplateId] = useState("");
  const [mode, setMode] = useState<"now" | "later">("now");
  const [scheduledLocal, setScheduledLocal] = useState("");
  const [timezone, setTimezone] = useState<(typeof SES_TIMEZONES)[number]>("Asia/Kolkata");
  const [recurrenceType, setRecurrenceType] = useState<"none" | "daily" | "weekly" | "monthly" | "cron">("none");
  const [testTo, setTestTo] = useState("");
  const [templates, setTemplates] = useState<SesTemplate[]>([]);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [campaignId, setCampaignId] = useState(editId ?? "");
  const [buildingTemplate, setBuildingTemplate] = useState(false);
  const [seasonalProducts, setSeasonalProducts] = useState<SeasonalCampaignCard[]>([]);
  const templateRequest = useRef(0);

  useEffect(() => {
    void api<{ settings: { defaultSenderName: string; defaultSenderEmail: string; defaultReplyTo: string } }>(
      "/ses-email/settings"
    )
      .then((r) => {
        setSenderName(r.settings.defaultSenderName);
        setSenderEmail(r.settings.defaultSenderEmail);
        setReplyTo(r.settings.defaultReplyTo);
      })
      .catch(() => undefined);

    void ensureStarterEmailTemplates(api)
      .then((r) => setTemplates(r.templates))
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load templates"));
  }, [api]);

  useEffect(() => {
    if (!editId) return;
    void api<{ campaign: SesCampaign }>(`/ses-email/campaigns/${editId}`)
      .then((r) => {
        const c = r.campaign;
        setCampaignId(c.campaignId);
        setName(c.name);
        setSubject(c.subject);
        setSenderName(c.senderName);
        setSenderEmail(c.senderEmail);
        setReplyTo(c.replyTo);
        setHtmlBody(c.htmlBody);
        setTemplateId(c.templateId ?? "");
        if (c.scheduledAt) {
          setMode("later");
          setScheduledLocal(c.scheduledAt.slice(0, 16));
        }
        setTimezone((c.timezone as (typeof SES_TIMEZONES)[number]) || "Asia/Kolkata");
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Load failed"));
  }, [api, editId]);

  const christmasSendBlocked =
    templateId === CHRISTMAS_CAMPAIGN_TEMPLATE_ID && !christmasCampaignCanSend(htmlBody);

  const applyTemplate = async (id: string) => {
    const request = ++templateRequest.current;
    setTemplateId(id);
    setSeasonalProducts([]);
    if (!id) return;
    setError("");
    if (id === CHRISTMAS_CAMPAIGN_TEMPLATE_ID) {
      setBuildingTemplate(true);
      try {
        const built = await loadChristmasCampaignEmail(api);
        if (request !== templateRequest.current) return;
        setSubject(built.subject);
        setHtmlBody(built.html);
        setSeasonalProducts(built.products);
        if (!name.trim()) setName(built.name);
        if (!built.canSend) setError(built.warning);
      } catch (err) {
        if (request !== templateRequest.current) return;
        setHtmlBody("");
        setError(err instanceof Error ? err.message : "Could not load Christmas products");
      } finally {
        if (request === templateRequest.current) setBuildingTemplate(false);
      }
      return;
    }
    try {
      const fromList = templates.find((t) => t.templateId === id);
      if (fromList?.htmlBody) {
        setSubject(fromList.subject);
        setHtmlBody(fromList.htmlBody);
        if (!name.trim()) setName(fromList.name);
        return;
      }
      const res = await api<{ template: SesTemplate }>(`/ses-email/templates/${id}`);
      if (request !== templateRequest.current) return;
      setSubject(res.template.subject);
      setHtmlBody(res.template.htmlBody);
      if (!name.trim()) setName(res.template.name);
    } catch (err) {
      if (request !== templateRequest.current) return;
      setError(err instanceof Error ? err.message : "Failed to load template");
    }
  };

  const buildPayload = (): Record<string, unknown> => {
    const payload: Record<string, unknown> = {
      name,
      subject,
      senderName,
      senderEmail,
      replyTo,
      htmlBody,
      timezone,
      recurrenceType,
      templateId: templateId || undefined,
    };
    if (mode === "later" && scheduledLocal) {
      payload.scheduledAt = new Date(scheduledLocal).toISOString();
    }
    return payload;
  };

  const persistCampaign = async (): Promise<string> => {
    const payload = buildPayload();
    let id = campaignId;
    if (id) {
      await api(`/ses-email/campaigns/${id}`, { method: "PUT", body: JSON.stringify(payload) });
    } else {
      const created = await api<{ campaign: SesCampaign }>("/ses-email/campaigns", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      id = created.campaign.campaignId;
      setCampaignId(id);
    }
    return id;
  };

  const save = async (sendNow: boolean) => {
    if (christmasSendBlocked) {
      setError(CHRISTMAS_CAMPAIGN_EMPTY_WARNING);
      return;
    }
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const id = await persistCampaign();

      if (sendNow) {
        await api(`/ses-email/campaigns/${id}`, {
          method: "PUT",
          body: JSON.stringify({ action: "send_now" }),
        });
        setMessage("Campaign queued for sending.");
      } else if (mode === "later") {
        setMessage("Campaign scheduled.");
      } else {
        setMessage("Draft saved. Upload recipients next.");
      }
      router.push(`/admin/email/campaigns/${id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  };

  const sendTest = async () => {
    if (!testTo.trim()) {
      setError("Enter a test email address.");
      return;
    }
    if (!name.trim() || !subject.trim() || !htmlBody.trim()) {
      setError("Campaign name, subject, and HTML body are required before sending a test.");
      return;
    }
    if (christmasSendBlocked) {
      setError(CHRISTMAS_CAMPAIGN_EMPTY_WARNING);
      return;
    }
    setTesting(true);
    setError("");
    setMessage("");
    try {
      // Persist current editor content (including selected template) before test send.
      const id = await persistCampaign();
      await api("/ses-email/test", {
        method: "POST",
        body: JSON.stringify({ campaignId: id, to: testTo.trim() }),
      });
      setMessage(`Test email sent to ${testTo.trim()} using the current template content.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Test send failed");
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <h1 className="text-2xl font-bold text-primary">Compose Email</h1>
      <p className="text-sm text-slate-500">
        Variables: <code>{"{{name}}"}</code> <code>{"{{company}}"}</code> <code>{"{{email}}"}</code>
        {" · "}
        Unsubscribe: <code>{"{{unsubscribe}}"}</code>
      </p>

      <div className="space-y-4 rounded-xl border bg-white p-5">
        <label className="block text-sm">
          Campaign name
          <input className="mt-1 w-full border rounded-lg px-3 py-2" value={name} onChange={(e) => setName(e.target.value)} required />
        </label>
        <label className="block text-sm">
          Subject
          <input className="mt-1 w-full border rounded-lg px-3 py-2" value={subject} onChange={(e) => setSubject(e.target.value)} required />
        </label>
        <div className="grid sm:grid-cols-3 gap-3">
          <label className="block text-sm">
            Sender name
            <input className="mt-1 w-full border rounded-lg px-3 py-2" value={senderName} onChange={(e) => setSenderName(e.target.value)} />
          </label>
          <label className="block text-sm">
            Sender email
            <input className="mt-1 w-full border rounded-lg px-3 py-2" value={senderEmail} onChange={(e) => setSenderEmail(e.target.value)} />
          </label>
          <label className="block text-sm">
            Reply-To
            <input className="mt-1 w-full border rounded-lg px-3 py-2" value={replyTo} onChange={(e) => setReplyTo(e.target.value)} />
          </label>
        </div>

        <label className="block text-sm">
          Email template
          <select
            className="mt-1 w-full border rounded-lg px-3 py-2"
            value={templateId}
            onChange={(e) => void applyTemplate(e.target.value)}
          >
            <option value="">Custom HTML (no template)</option>
            {templates.map((t) => (
              <option key={t.templateId} value={t.templateId}>
                {t.name}
              </option>
            ))}
          </select>
          <span className="mt-1 block text-xs text-slate-500">
            Selecting a template fills subject and HTML. Christmas Special fills the email with current Christmas products. Send Test / Send Campaign use this content.
          </span>
        </label>
        {buildingTemplate && (
          <p className="text-sm text-slate-500">Loading Christmas products for the email preview…</p>
        )}
        {christmasSendBlocked && !buildingTemplate && (
          <p className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900" role="alert">
            {CHRISTMAS_CAMPAIGN_EMPTY_WARNING}
          </p>
        )}

        <label className="block text-sm">
          HTML body
          <textarea
            className="mt-1 w-full border rounded-lg px-3 py-2 font-mono text-xs min-h-[220px]"
            value={htmlBody}
            onChange={(e) => setHtmlBody(e.target.value)}
          />
        </label>

        <div className="flex flex-wrap gap-4 text-sm">
          <label className="flex items-center gap-2">
            <input type="radio" checked={mode === "now"} onChange={() => setMode("now")} />
            Send immediately (after save)
          </label>
          <label className="flex items-center gap-2">
            <input type="radio" checked={mode === "later"} onChange={() => setMode("later")} />
            Schedule for later
          </label>
        </div>

        {mode === "later" && (
          <div className="grid sm:grid-cols-3 gap-3">
            <label className="block text-sm sm:col-span-1">
              Date & time
              <input
                type="datetime-local"
                className="mt-1 w-full border rounded-lg px-3 py-2"
                value={scheduledLocal}
                onChange={(e) => setScheduledLocal(e.target.value)}
              />
            </label>
            <label className="block text-sm">
              Time zone
              <select
                className="mt-1 w-full border rounded-lg px-3 py-2"
                value={timezone}
                onChange={(e) => setTimezone(e.target.value as (typeof SES_TIMEZONES)[number])}
              >
                {SES_TIMEZONES.map((tz) => (
                  <option key={tz} value={tz}>
                    {tz}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-sm">
              Recurrence
              <select
                className="mt-1 w-full border rounded-lg px-3 py-2"
                value={recurrenceType}
                onChange={(e) => setRecurrenceType(e.target.value as typeof recurrenceType)}
              >
                <option value="none">One-time</option>
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
              </select>
            </label>
          </div>
        )}

        <div className="flex flex-wrap gap-2 pt-2">
          <button
            type="button"
            disabled={saving || testing || buildingTemplate || christmasSendBlocked || !name || !subject}
            onClick={() => void save(false)}
            className="rounded-lg border px-4 py-2 text-sm font-medium hover:bg-slate-50 disabled:opacity-50"
          >
            Save draft
          </button>
          <button
            type="button"
            disabled={saving || testing || buildingTemplate || christmasSendBlocked || !name || !subject}
            onClick={() => void save(mode === "now")}
            className="rounded-lg bg-nav text-white px-4 py-2 text-sm font-medium disabled:opacity-50"
          >
            {mode === "later" ? "Schedule campaign" : "Save & send now"}
          </button>
        </div>

        <div className="border-t pt-4 flex flex-wrap gap-2 items-end">
          <label className="block text-sm flex-1 min-w-[200px]">
            Test email to
            <input
              type="email"
              className="mt-1 w-full border rounded-lg px-3 py-2"
              value={testTo}
              onChange={(e) => setTestTo(e.target.value)}
              placeholder="you@example.com"
            />
          </label>
          <button
            type="button"
            disabled={testing || saving || buildingTemplate || christmasSendBlocked}
            onClick={() => void sendTest()}
            className="rounded-lg border border-nav text-nav px-4 py-2 text-sm font-medium disabled:opacity-50"
          >
            {testing ? "Sending…" : "Send test"}
          </button>
        </div>

        {seasonalProducts.length > 0 && (
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm">
            <p className="font-medium text-slate-800">Christmas products in this email</p>
            <ul className="mt-1 space-y-1 text-slate-600">
              {seasonalProducts.map((product) => (
                <li key={product.slug}>
                  {product.name} · {product.priceLabel}
                </li>
              ))}
            </ul>
          </div>
        )}
        {htmlBody.includes("<table") && (
          <div>
            <p className="text-sm font-medium text-slate-800">Email preview</p>
            <p className="mb-2 text-xs text-slate-500">This is the message recipients will receive.</p>
            <iframe
              title="Email preview"
              sandbox=""
              srcDoc={htmlBody}
              className="h-[640px] w-full rounded-lg border bg-white"
            />
          </div>
        )}

        {message && <p className="text-green-600 text-sm">{message}</p>}
        {error && (
          <p className="text-red-600 text-sm whitespace-pre-wrap break-words" role="alert">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}

export default function ComposePage() {
  return (
    <Suspense fallback={<p className="text-slate-500">Loading…</p>}>
      <ComposeInner />
    </Suspense>
  );
}

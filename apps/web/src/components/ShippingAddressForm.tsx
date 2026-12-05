"use client";

import { memo, startTransition, useCallback, useEffect, useRef, useState, type ChangeEvent } from "react";
import { currencyForCountryCode, SHOPPING_COUNTRY_ISO, SHOPPING_COUNTRY_UNAVAILABLE_MESSAGE, type ShippingAddress } from "@blossompot/shared";
import { isListedShoppingCountry } from "@/lib/gbo-delivery-countries";
import { LeadCaptureInput } from "@/components/LeadCaptureInput";
import { PhoneInput, buildPhoneValue } from "@/components/PhoneInput";
import { CountryRegionFields } from "@/components/CountryRegionFields";
import { DeliveryCountrySelect } from "@/components/DeliveryCountrySelect";
import { orderedCountryDialCodes } from "@/lib/country-codes";
import { regionOptionsForCountry } from "@/lib/checkout-regions";
import { useGboDeliveryCountries } from "@/lib/gbo-delivery-countries";
import { useCurrency } from "@/lib/currency-context";
import {
  emptyShippingAddress,
  loadSavedAddresses,
  saveShippingAddress,
  deleteSavedAddress,
  formatAddressLine,
  type SavedShippingAddress,
} from "@/lib/shipping-address";
import {
  giftMessageChoice,
  loadCheckoutGiftMessages,
  type GiftMessageChoice,
} from "@/lib/gift-messages";

function splitPhone(phone: string): { iso: string; local: string } {
  const digits = phone.replace(/\D/g, "");
  if (!digits) return { iso: "", local: "" };

  const countries = orderedCountryDialCodes();
  const byDialLen = [...countries].sort(
    (a, b) => b.dial.replace(/\D/g, "").length - a.dial.replace(/\D/g, "").length
  );
  for (const c of byDialLen) {
    const code = c.dial.replace(/\D/g, "");
    if (code && digits.startsWith(code) && digits.length > code.length) {
      return { iso: c.iso, local: digits.slice(code.length) };
    }
  }
  return { iso: "", local: digits };
}

const GiftMessageSelect = memo(function GiftMessageSelect({
  choice,
  messages,
  onPick,
}: {
  choice: GiftMessageChoice;
  messages: string[];
  onPick: (value: string) => void;
}) {
  const value = choice === "unset" ? "" : choice === "custom" ? "custom" : String(choice);
  return (
    <div className="relative">
      <select
        aria-label="Message For Your Loved Ones"
        value={value}
        onChange={(e) => onPick(e.target.value)}
        className="w-full appearance-none border border-slate-300 rounded-lg bg-white px-3 py-2 pr-10 text-sm leading-snug focus:outline-none focus:ring-2 focus:ring-accent"
      >
        <option value="" disabled>
          Choose a message
        </option>
        {messages.map((message, index) => (
          <option key={message} value={String(index)}>
            {message}
          </option>
        ))}
        <option value="custom">Write Your Own Message</option>
      </select>
      <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-slate-500" aria-hidden>
        <svg className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
          <path
            fillRule="evenodd"
            d="M5.23 7.21a.75.75 0 0 1 1.06.02L10 11.17l3.71-3.94a.75.75 0 1 1 1.08 1.04l-4.25 4.5a.75.75 0 0 1-1.08 0l-4.25-4.5a.75.75 0 0 1 .02-1.06z"
            clipRule="evenodd"
          />
        </svg>
      </span>
    </div>
  );
});

const GiftMessageTextarea = memo(function GiftMessageTextarea({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const [text, setText] = useState(value);
  const focused = useRef(false);

  useEffect(() => {
    if (focused.current) return;
    setText(value);
  }, [value]);

  return (
    <div>
      <textarea
        value={text}
        onFocus={() => {
          focused.current = true;
        }}
        onBlur={() => {
          focused.current = false;
        }}
        onChange={(e) => {
          setText(e.target.value);
          onChange(e.target.value);
        }}
        required
        rows={4}
        maxLength={500}
        placeholder="Write a personal note — it will appear on the shipping label"
        aria-label="Gift message"
        className="w-full border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-accent text-sm leading-relaxed"
      />
      <p className="text-xs text-slate-500 mt-1">Printed on the shipping label · {text.length}/500</p>
    </div>
  );
});

interface Props {
  value: ShippingAddress;
  onChange: (address: ShippingAddress) => void;
  onFieldLeadCapture?: (field: string, value: string) => void;
  saveForLater: boolean;
  onSaveForLaterChange: (checked: boolean) => void;
}

export const ShippingAddressForm = memo(function ShippingAddressForm({
  value,
  onChange,
  onFieldLeadCapture,
  saveForLater,
  onSaveForLaterChange,
}: Props) {
  const [draft, setDraft] = useState(value);
  const lastSent = useRef(value);
  const [saved, setSaved] = useState<SavedShippingAddress[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [phoneCountry, setPhoneCountry] = useState("");
  const [phoneLocal, setPhoneLocal] = useState("");
  const { countries } = useGboDeliveryCountries();
  const [addressNotice, setAddressNotice] = useState("");
  const [giftMessages, setGiftMessages] = useState<string[]>([]);
  const [messageChoice, setMessageChoice] = useState<GiftMessageChoice>("unset");
  const messageChoiceLocked = useRef(false);
  const { setDisplayCurrency } = useCurrency();
  const draftRef = useRef(draft);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const leadRef = useRef(onFieldLeadCapture);
  leadRef.current = onFieldLeadCapture;
  const countriesRef = useRef(countries);
  countriesRef.current = countries;
  const phoneCountryRef = useRef(phoneCountry);
  const phoneLocalRef = useRef(phoneLocal);
  const setDisplayCurrencyRef = useRef(setDisplayCurrency);
  setDisplayCurrencyRef.current = setDisplayCurrency;
  const giftMessagesRef = useRef(giftMessages);
  giftMessagesRef.current = giftMessages;
  const messageChoiceRef = useRef(messageChoice);
  messageChoiceRef.current = messageChoice;

  useEffect(() => {
    if (value === lastSent.current) return;
    lastSent.current = value;
    draftRef.current = value;
    setDraft(value);
  }, [value]);

  useEffect(() => {
    const messages = loadCheckoutGiftMessages();
    setGiftMessages(messages);
  }, []);

  useEffect(() => {
    if (messageChoiceLocked.current || giftMessages.length === 0) return;
    setMessageChoice(giftMessageChoice(draft.senderMessage ?? "", giftMessages));
  }, [giftMessages, draft.senderMessage]);

  useEffect(() => {
    const addresses = loadSavedAddresses();
    setSaved(addresses);
  }, []);

  // Resync country/local boxes when phone is set from a saved address / prefills.
  useEffect(() => {
    const incoming = draft.phone ?? "";
    const current = buildPhoneValue(phoneCountryRef.current, phoneLocalRef.current);
    if (!incoming && !phoneLocalRef.current) {
      if (phoneCountryRef.current) {
        phoneCountryRef.current = "";
        setPhoneCountry("");
      }
      return;
    }
    if (incoming === current) return;
    const parts = splitPhone(incoming);
    phoneCountryRef.current = parts.iso;
    phoneLocalRef.current = parts.local;
    setPhoneCountry(parts.iso);
    setPhoneLocal(parts.local);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only react to external phone changes
  }, [draft.phone]);

  useEffect(() => {
    if (!saved.length || !draft.line1) return;
    const match = saved.find(
      (a) =>
        a.line1 === draft.line1 &&
        a.city === draft.city &&
        a.postalCode === draft.postalCode &&
        a.name === draft.name
    );
    if (match) setSelectedId(match.id);
  }, [saved, draft.line1, draft.city, draft.postalCode, draft.name]);

  const publish = useCallback((next: ShippingAddress, urgent: boolean) => {
    draftRef.current = next;
    lastSent.current = next;
    onChangeRef.current(next);
    if (urgent) setDraft(next);
    else startTransition(() => setDraft(next));
  }, []);

  const update = useCallback((field: keyof ShippingAddress, fieldValue: string) => {
    publish({ ...draftRef.current, [field]: fieldValue }, false);
    if (field === "name" || field === "email" || field === "phone") {
      leadRef.current?.(field, fieldValue);
    }
  }, [publish]);

  const onSenderName = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => update("senderName", event.target.value),
    [update]
  );
  const onRecipientName = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => update("name", event.target.value),
    [update]
  );
  const onEmail = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => update("email", event.target.value),
    [update]
  );
  const onLine1 = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => update("line1", event.target.value),
    [update]
  );
  const onLine2 = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => update("line2", event.target.value),
    [update]
  );
  const onCity = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => update("city", event.target.value),
    [update]
  );
  const onGiftMessage = useCallback((message: string) => update("senderMessage", message), [update]);
  const onRegion = useCallback(
    (next: { state: string; postalCode: string }) => {
      publish({ ...draftRef.current, state: next.state, postalCode: next.postalCode }, false);
    },
    [publish]
  );
  const onPhoneCountry = useCallback(
    (iso: string) => {
      phoneCountryRef.current = iso;
      setPhoneCountry(iso);
      update("phone", buildPhoneValue(iso, phoneLocalRef.current));
    },
    [update]
  );
  const onPhoneLocal = useCallback(
    (local: string) => {
      phoneLocalRef.current = local;
      startTransition(() => setPhoneLocal(local));
      update("phone", buildPhoneValue(phoneCountryRef.current, local));
    },
    [update]
  );

  const onGiftPick = useCallback(
    (next: string) => {
      if (next === "custom") {
        messageChoiceLocked.current = true;
        const current = draftRef.current.senderMessage ?? "";
        const messages = giftMessagesRef.current;
        const choice = messageChoiceRef.current;
        const matchesSuggestion =
          typeof choice === "number" ? current === messages[choice] : messages.includes(current.trim());
        setMessageChoice("custom");
        if (matchesSuggestion) publish({ ...draftRef.current, senderMessage: "" }, true);
        return;
      }
      if (next === "") return;
      const index = Number(next);
      messageChoiceLocked.current = true;
      setMessageChoice(index);
      publish({ ...draftRef.current, senderMessage: giftMessagesRef.current[index] ?? "" }, true);
    },
    [publish]
  );

  const changeCountry = useCallback(
    (iso: string) => {
      const next = iso.trim().toUpperCase();
      const list = countriesRef.current;
      if (!isListedShoppingCountry(next, list)) return;
      const current = draftRef.current;
      const regions = regionOptionsForCountry(next);
      const nextState = regions?.some((r) => r.code === current.state) ? current.state : "";
      phoneCountryRef.current = next;
      setPhoneCountry(next);
      setAddressNotice("");
      publish(
        {
          ...current,
          country: next,
          state: nextState,
          postalCode: isListedShoppingCountry(current.country, list) ? current.postalCode : "",
          phone: buildPhoneValue(next, phoneLocalRef.current),
        },
        true
      );
      if (next === SHOPPING_COUNTRY_ISO) setDisplayCurrencyRef.current(currencyForCountryCode(next));
    },
    [publish]
  );

  const useSaved = (address: SavedShippingAddress) => {
    if (!isListedShoppingCountry(address.country, countriesRef.current)) {
      setSelectedId(null);
      setAddressNotice(SHOPPING_COUNTRY_UNAVAILABLE_MESSAGE);
      return;
    }
    const current = draftRef.current;
    setAddressNotice("");
    setSelectedId(address.id);
    publish(
      {
        name: address.name,
        line1: address.line1,
        line2: address.line2,
        city: address.city,
        state: address.state,
        postalCode: address.postalCode,
        country: address.country || "US",
        phone: address.phone,
        email: address.email,
        senderName: current.senderName || address.senderName,
        senderMessage: current.senderMessage || address.senderMessage,
      },
      true
    );
  };

  const startNewAddress = () => {
    const current = draftRef.current;
    setSelectedId(null);
    setAddressNotice("");
    publish(
      {
        ...emptyShippingAddress(),
        email: current.email,
        phone: current.phone,
        senderName: current.senderName,
        senderMessage: current.senderMessage,
      },
      true
    );
  };

  const handleDeleteSaved = (id: string) => {
    deleteSavedAddress(id);
    const next = loadSavedAddresses();
    setSaved(next);
    if (selectedId === id) {
      setSelectedId(null);
      publish(emptyShippingAddress(), true);
    }
  };

  const handleSaveCurrent = () => {
    const entry = saveShippingAddress(draftRef.current);
    setSaved(loadSavedAddresses());
    setSelectedId(entry.id);
  };

  return (
    <section className="rounded-lg border border-slate-200 bg-white p-5 sm:p-6 space-y-5">
      <div>
        <h2 className="text-lg font-bold text-slate-900">Shipping Address</h2>
        <p className="text-sm text-slate-600 mt-1">
          Enter the recipient’s delivery address in the United States.
        </p>
      </div>

      {saved.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-semibold text-slate-700">Saved addresses</p>
            <button
              type="button"
              onClick={startNewAddress}
              className="text-sm text-nav font-medium hover:underline"
            >
              + Add new
            </button>
          </div>
          <ul className="space-y-2">
            {saved.map((address) => {
              const active = selectedId === address.id;
              return (
                <li
                  key={address.id}
                  className={`rounded-lg border p-3 text-sm transition ${
                    active ? "border-nav bg-violet-50/50" : "border-slate-200 hover:border-slate-300"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => useSaved(address)}
                      className="flex-1 text-left min-w-0"
                    >
                      <p className="font-semibold text-slate-900">{address.label}</p>
                      <p className="text-slate-600 truncate">{address.name}</p>
                      <p className="text-slate-500 text-xs mt-0.5">{formatAddressLine(address)}</p>
                    </button>
                    <div className="flex shrink-0 gap-2">
                      {!active && (
                        <button
                          type="button"
                          onClick={() => useSaved(address)}
                          className="text-xs text-nav font-medium hover:underline"
                        >
                          Use
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleDeleteSaved(address.id)}
                        className="text-xs text-red-500 hover:underline"
                        aria-label={`Delete ${address.label}`}
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <div className="space-y-4 pt-1">
        {saved.length > 0 && selectedId === null && draft.line1 && (
          <p className="text-sm font-medium text-slate-700">Delivery address</p>
        )}
        {saved.length > 0 && selectedId === null && !draft.line1 && (
          <p className="text-sm text-slate-500">Select a saved address or enter a new one below.</p>
        )}

        <LeadCaptureInput
            label="Sender name (your name)"
            value={draft.senderName ?? ""}
            onChange={onSenderName}
            placeholder="So the recipient knows who sent this gift"
            required
            autoComplete="nickname"
          />
          <fieldset className="space-y-2">
            <legend className="block text-sm font-medium text-slate-700 mb-2">
              Message For Your Loved Ones
            </legend>
            <GiftMessageSelect choice={messageChoice} messages={giftMessages} onPick={onGiftPick} />
            {messageChoice !== "unset" ? (
              <GiftMessageTextarea value={draft.senderMessage ?? ""} onChange={onGiftMessage} />
            ) : (
              <p className="text-xs text-slate-500">Choose a message, or write your own.</p>
            )}
          </fieldset>
          <LeadCaptureInput
            label="Recipient name"
            value={draft.name}
            onChange={onRecipientName}
            placeholder="Recipient's Name"
            required
            autoComplete="name"
          />
          <LeadCaptureInput
            label="Email"
            type="email"
            value={draft.email}
            onChange={onEmail}
            required
            autoComplete="email"
          />
          <div>
            <PhoneInput
              label="Phone"
              countryIso={phoneCountry}
              localNumber={phoneLocal}
              onCountryChange={onPhoneCountry}
              onLocalNumberChange={onPhoneLocal}
              required
              compact
              placeholder="Mobile number"
              className="text-sm"
              selectClassName="border-slate-300 focus:outline-none focus:ring-2 focus:ring-accent"
              inputClassName="border-slate-300 focus:outline-none focus:ring-2 focus:ring-accent"
            />
            <p className="text-xs text-slate-500 mt-1">
              Country code is for contact; coupons match the mobile number.
            </p>
          </div>
          <LeadCaptureInput
            label="Street address"
            value={draft.line1}
            onChange={onLine1}
            placeholder="House number and street"
            required
            autoComplete="address-line1"
          />
          <LeadCaptureInput
            label="Apartment, suite, etc. (optional)"
            value={draft.line2 ?? ""}
            onChange={onLine2}
            autoComplete="address-line2"
          />
          <div className="grid sm:grid-cols-2 gap-4">
            <LeadCaptureInput
              label="City"
              value={draft.city}
              onChange={onCity}
              required
              autoComplete="address-level2"
            />
            <DeliveryCountrySelect
              country={draft.country}
              countries={countries}
              onCountry={changeCountry}
              notice={addressNotice}
            />
          </div>
          <CountryRegionFields countryIso={draft.country} value={draft} onChange={onRegion} />

          <div className="flex flex-wrap items-center gap-4 pt-1">
            <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={saveForLater}
                onChange={(e) => onSaveForLaterChange(e.target.checked)}
                className="rounded border-slate-300 text-nav focus:ring-accent"
              />
              Save this address for future orders
            </label>
            <button
              type="button"
              onClick={handleSaveCurrent}
              className="text-sm text-nav font-medium hover:underline"
            >
              Save now
            </button>
          </div>
        </div>
    </section>
  );
});

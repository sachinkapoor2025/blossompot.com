"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { currencyForCountryCode, SHOPPING_COUNTRY_ISO, SHOPPING_COUNTRY_UNAVAILABLE_MESSAGE, type ShippingAddress } from "@blossompot/shared";
import { isListedShoppingCountry } from "@/lib/gbo-delivery-countries";
import { LeadCaptureInput } from "@/components/LeadCaptureInput";
import { PhoneInput, buildPhoneValue } from "@/components/PhoneInput";
import { CountryRegionFields } from "@/components/CountryRegionFields";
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

interface Props {
  value: ShippingAddress;
  onChange: (address: ShippingAddress) => void;
  onFieldLeadCapture?: (field: string, value: string) => void;
  saveForLater: boolean;
  onSaveForLaterChange: (checked: boolean) => void;
}

export function ShippingAddressForm({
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
  const countryOptions = useMemo(
    () =>
      countries.map((country) => (
        <option key={country.countryCode} value={country.countryCode}>
          {country.countryName}
        </option>
      )),
    [countries]
  );
  const [addressNotice, setAddressNotice] = useState("");
  const [giftMessages, setGiftMessages] = useState<string[]>([]);
  const [messageChoice, setMessageChoice] = useState<GiftMessageChoice>("unset");
  const messageChoiceLocked = useRef(false);
  const { setDisplayCurrency } = useCurrency();

  useEffect(() => {
    if (value === lastSent.current) return;
    lastSent.current = value;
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
    const current = buildPhoneValue(phoneCountry, phoneLocal);
    if (!incoming && !phoneLocal) {
      if (phoneCountry) setPhoneCountry("");
      return;
    }
    if (incoming === current) return;
    const parts = splitPhone(incoming);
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

  const chooseGiftMessage = (index: number) => {
    messageChoiceLocked.current = true;
    setMessageChoice(index);
    update("senderMessage", giftMessages[index] ?? "");
  };

  const chooseCustomGiftMessage = () => {
    messageChoiceLocked.current = true;
    const current = draft.senderMessage ?? "";
    const matchesSuggestion =
      typeof messageChoice === "number"
        ? current === giftMessages[messageChoice]
        : giftMessages.includes(current.trim());
    setMessageChoice("custom");
    if (matchesSuggestion) update("senderMessage", "");
  };

  const emit = (next: ShippingAddress) => {
    lastSent.current = next;
    setDraft(next);
    onChange(next);
  };

  const update = (field: keyof ShippingAddress, fieldValue: string) => {
    emit({ ...draft, [field]: fieldValue });
    if (onFieldLeadCapture && (field === "name" || field === "email" || field === "phone")) {
      onFieldLeadCapture(field, fieldValue);
    }
  };

  const changeCountry = (iso: string) => {
    const next = iso.trim().toUpperCase();
    if (!isListedShoppingCountry(next, countries)) return;
    const regions = regionOptionsForCountry(next);
    const nextState = regions?.some((r) => r.code === draft.state) ? draft.state : "";
    const nextPhone = buildPhoneValue(next, phoneLocal);
    setPhoneCountry(next);
    setAddressNotice("");
    emit({
      ...draft,
      country: next,
      state: nextState,
      postalCode: isListedShoppingCountry(draft.country, countries) ? draft.postalCode : "",
      phone: nextPhone,
    });
    if (next === SHOPPING_COUNTRY_ISO) setDisplayCurrency(currencyForCountryCode(next));
  };

  const useSaved = (address: SavedShippingAddress) => {
    if (!isListedShoppingCountry(address.country, countries)) {
      setSelectedId(null);
      setAddressNotice(SHOPPING_COUNTRY_UNAVAILABLE_MESSAGE);
      return;
    }
    setAddressNotice("");
    setSelectedId(address.id);
    emit({
      name: address.name,
      line1: address.line1,
      line2: address.line2,
      city: address.city,
      state: address.state,
      postalCode: address.postalCode,
      country: address.country || "US",
      phone: address.phone,
      email: address.email,
      // Keep sister/sender details across address picks
      senderName: draft.senderName || address.senderName,
      senderMessage: draft.senderMessage || address.senderMessage,
    });
  };

  const startNewAddress = () => {
    setSelectedId(null);
    setAddressNotice("");
    emit({
      ...emptyShippingAddress(),
      email: draft.email,
      phone: draft.phone,
      senderName: draft.senderName,
      senderMessage: draft.senderMessage,
    });
  };

  const handleDeleteSaved = (id: string) => {
    deleteSavedAddress(id);
    const next = loadSavedAddresses();
    setSaved(next);
    if (selectedId === id) {
      setSelectedId(null);
      emit(emptyShippingAddress());
    }
  };

  const handleSaveCurrent = () => {
    const entry = saveShippingAddress(draft);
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
            onChange={(e) => update("senderName", e.target.value)}
            placeholder="So the recipient knows who sent this gift"
            required
            autoComplete="nickname"
          />
          <fieldset className="space-y-2">
            <legend className="block text-sm font-medium text-slate-700 mb-2">
              Message For Your Loved Ones
            </legend>
            <div className="relative">
              <select
                aria-label="Message For Your Loved Ones"
                value={messageChoice === "unset" ? "" : messageChoice === "custom" ? "custom" : String(messageChoice)}
                onChange={(e) => {
                  const next = e.target.value;
                  if (next === "custom") chooseCustomGiftMessage();
                  else if (next !== "") chooseGiftMessage(Number(next));
                }}
                className="w-full appearance-none border border-slate-300 rounded-lg bg-white px-3 py-2 pr-10 text-sm leading-snug focus:outline-none focus:ring-2 focus:ring-accent"
              >
                <option value="" disabled>
                  Choose a message
                </option>
                {giftMessages.map((message, index) => (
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
            {messageChoice !== "unset" ? (
              <div>
                <textarea
                  value={draft.senderMessage ?? ""}
                  onChange={(e) => update("senderMessage", e.target.value)}
                  required
                  rows={4}
                  maxLength={500}
                  placeholder="Write a personal note — it will appear on the shipping label"
                  aria-label="Gift message"
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-accent text-sm leading-relaxed"
                />
                <p className="text-xs text-slate-500 mt-1">
                  Printed on the shipping label · {(draft.senderMessage ?? "").length}/500
                </p>
              </div>
            ) : (
              <p className="text-xs text-slate-500">Choose a message, or write your own.</p>
            )}
          </fieldset>
          <LeadCaptureInput
            label="Recipient name"
            value={draft.name}
            onChange={(e) => update("name", e.target.value)}
            placeholder="Recipient's Name"
            required
            autoComplete="name"
          />
          <LeadCaptureInput
            label="Email"
            type="email"
            value={draft.email}
            onChange={(e) => update("email", e.target.value)}
            required
            autoComplete="email"
          />
          <div>
            <PhoneInput
              label="Phone"
              countryIso={phoneCountry}
              localNumber={phoneLocal}
              onCountryChange={(iso) => {
                setPhoneCountry(iso);
                update("phone", buildPhoneValue(iso, phoneLocal));
              }}
              onLocalNumberChange={(local) => {
                setPhoneLocal(local);
                update("phone", buildPhoneValue(phoneCountry, local));
              }}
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
            onChange={(e) => update("line1", e.target.value)}
            placeholder="House number and street"
            required
            autoComplete="address-line1"
          />
          <LeadCaptureInput
            label="Apartment, suite, etc. (optional)"
            value={draft.line2 ?? ""}
            onChange={(e) => update("line2", e.target.value)}
            autoComplete="address-line2"
          />
          <div className="grid sm:grid-cols-2 gap-4">
            <LeadCaptureInput
              label="City"
              value={draft.city}
              onChange={(e) => update("city", e.target.value)}
              required
              autoComplete="address-level2"
            />
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Country</label>
              <select
                value={isListedShoppingCountry(draft.country, countries) ? draft.country : ""}
                onChange={(e) => changeCountry(e.target.value)}
                required
                autoComplete="country"
                aria-label="Country"
                className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-accent"
              >
                {!isListedShoppingCountry(draft.country, countries) ? (
                  <option value="">Select a delivery country</option>
                ) : null}
                {countryOptions}
              </select>
              {addressNotice || !isListedShoppingCountry(draft.country, countries) ? (
                <p className="mt-1 text-sm text-red-600">
                  {addressNotice || SHOPPING_COUNTRY_UNAVAILABLE_MESSAGE}
                </p>
              ) : null}
            </div>
          </div>
          <CountryRegionFields
            countryIso={draft.country}
            value={draft}
            onChange={({ state, postalCode }) => emit({ ...draft, state, postalCode })}
          />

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
}

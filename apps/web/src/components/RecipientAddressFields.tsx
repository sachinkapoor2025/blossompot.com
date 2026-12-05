"use client";

import { startTransition, useCallback, useEffect, useRef, useState, type ChangeEvent } from "react";
import { type ShippingAddress } from "@blossompot/shared";
import { isListedShoppingCountry } from "@/lib/gbo-delivery-countries";
import { LeadCaptureInput } from "@/components/LeadCaptureInput";
import { PhoneInput, buildPhoneValue } from "@/components/PhoneInput";
import { CountryRegionFields } from "@/components/CountryRegionFields";
import { DeliveryCountrySelect } from "@/components/DeliveryCountrySelect";
import { orderedCountryDialCodes } from "@/lib/country-codes";
import { regionOptionsForCountry } from "@/lib/checkout-regions";
import { useGboDeliveryCountries } from "@/lib/gbo-delivery-countries";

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

type Props = {
  value: ShippingAddress;
  onChange: (address: ShippingAddress) => void;
  title?: string;
};

/** Compact recipient-only address (sender fields come from the primary form). */
export function RecipientAddressFields({
  value,
  onChange,
  title = "Delivery address for this gift",
}: Props) {
  const [phoneCountry, setPhoneCountry] = useState("");
  const [phoneLocal, setPhoneLocal] = useState("");
  const { countries } = useGboDeliveryCountries();
  const latestRef = useRef(value);
  const pendingEcho = useRef(false);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const phoneCountryRef = useRef(phoneCountry);
  const phoneLocalRef = useRef(phoneLocal);
  const countriesRef = useRef(countries);
  countriesRef.current = countries;

  useEffect(() => {
    if (value === latestRef.current) {
      pendingEcho.current = false;
      return;
    }
    if (pendingEcho.current) return;
    latestRef.current = value;
  }, [value]);

  useEffect(() => {
    const incoming = latestRef.current.phone ?? "";
    const current = buildPhoneValue(phoneCountryRef.current, phoneLocalRef.current);
    if (!incoming && !phoneLocalRef.current) return;
    if (incoming === current) return;
    const parts = splitPhone(incoming);
    phoneCountryRef.current = parts.iso;
    phoneLocalRef.current = parts.local;
    setPhoneCountry(parts.iso);
    setPhoneLocal(parts.local);
  }, [value.phone]);

  const emit = useCallback((next: ShippingAddress) => {
    latestRef.current = next;
    pendingEcho.current = true;
    onChangeRef.current(next);
  }, []);

  const update = useCallback((field: keyof ShippingAddress, fieldValue: string) => {
    emit({ ...latestRef.current, [field]: fieldValue });
  }, [emit]);

  const onName = useCallback(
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
  const onRegion = useCallback(
    (next: { state: string; postalCode: string }) => {
      emit({ ...latestRef.current, state: next.state, postalCode: next.postalCode });
    },
    [emit]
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

  const changeCountry = useCallback(
    (iso: string) => {
      const next = iso.trim().toUpperCase();
      const list = countriesRef.current;
      if (!isListedShoppingCountry(next, list)) return;
      const current = latestRef.current;
      const regions = regionOptionsForCountry(next);
      const nextState = regions?.some((region) => region.code === current.state) ? current.state : "";
      phoneCountryRef.current = next;
      setPhoneCountry(next);
      emit({
        ...current,
        country: next,
        state: nextState,
        postalCode: isListedShoppingCountry(current.country, list) ? current.postalCode : "",
        phone: buildPhoneValue(next, phoneLocalRef.current),
      });
    },
    [emit]
  );

  return (
    <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50/40 p-4 space-y-3">
      <p className="text-sm font-semibold text-slate-800">{title}</p>
      <LeadCaptureInput
        label="Recipient name"
        value={value.name}
        onChange={onName}
        placeholder="Brother's full name"
        required
        autoComplete="name"
      />
      <LeadCaptureInput
        label="Email"
        type="email"
        value={value.email}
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
      </div>
      <LeadCaptureInput
        label="Street address"
        value={value.line1}
        onChange={onLine1}
        required
        autoComplete="address-line1"
      />
      <LeadCaptureInput
        label="Apt / suite (optional)"
        value={value.line2 ?? ""}
        onChange={onLine2}
        autoComplete="address-line2"
      />
      <div className="grid grid-cols-2 gap-3">
        <LeadCaptureInput
          label="City"
          value={value.city}
          onChange={onCity}
          required
          autoComplete="address-level2"
        />
        <DeliveryCountrySelect
          country={value.country}
          countries={countries}
          onCountry={changeCountry}
          showNotice={false}
          labelClassName="block text-sm font-medium text-slate-700"
          selectClassName="mt-1 w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-accent bg-white"
        />
      </div>
      <CountryRegionFields countryIso={value.country} value={value} onChange={onRegion} />
    </div>
  );
}

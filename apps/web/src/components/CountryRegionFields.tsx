"use client";

import { memo, useCallback, useEffect, useRef, useState, type ChangeEvent, type ReactNode } from "react";
import type { ShippingAddress } from "@blossompot/shared";
import { LeadCaptureInput } from "@/components/LeadCaptureInput";
import {
  AE_EMIRATES,
  AU_STATES,
  CA_PROVINCES,
  US_STATES,
  postalFieldLabel,
  postalInputMode,
  postalPlaceholder,
  regionFieldLabel,
  regionOptionsForCountry,
} from "@/lib/checkout-regions";

const REGION_OPTION_ELEMENTS: Record<string, ReactNode> = {
  US: US_STATES.map((region) => (
    <option key={region.code} value={region.code}>
      {region.name}
    </option>
  )),
  CA: CA_PROVINCES.map((region) => (
    <option key={region.code} value={region.code}>
      {region.name}
    </option>
  )),
  AU: AU_STATES.map((region) => (
    <option key={region.code} value={region.code}>
      {region.name}
    </option>
  )),
  AE: AE_EMIRATES.map((region) => (
    <option key={region.code} value={region.code}>
      {region.name}
    </option>
  )),
};

const RegionSelect = memo(function RegionSelect({
  countryIso,
  state,
  regionLabel,
  onState,
}: {
  countryIso: string;
  state: string;
  regionLabel: string;
  onState: (state: string) => void;
}) {
  const iso = countryIso.trim().toUpperCase();
  const regions = regionOptionsForCountry(iso);
  if (!regions) return null;
  return (
    <select
      value={state}
      onChange={(e) => onState(e.target.value)}
      required
      autoComplete="address-level1"
      className="w-full border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-accent bg-white"
    >
      <option value="">Select {regionLabel.toLowerCase()}</option>
      {REGION_OPTION_ELEMENTS[iso] ??
        regions.map((s) => (
          <option key={s.code} value={s.code}>
            {s.name}
          </option>
        ))}
    </select>
  );
});

const RegionTextInput = memo(function RegionTextInput({
  state,
  regionLabel,
  onState,
}: {
  state: string;
  regionLabel: string;
  onState: (state: string) => void;
}) {
  const [text, setText] = useState(state);
  const focused = useRef(false);

  useEffect(() => {
    if (focused.current) return;
    setText(state);
  }, [state]);

  return (
    <input
      value={text}
      onFocus={() => {
        focused.current = true;
      }}
      onBlur={() => {
        focused.current = false;
      }}
      onChange={(e) => {
        setText(e.target.value);
        onState(e.target.value);
      }}
      required
      autoComplete="address-level1"
      placeholder={regionLabel}
      className="w-full border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-accent"
    />
  );
});

export function CountryRegionFields({
  countryIso,
  value,
  onChange,
}: {
  countryIso: string;
  value: ShippingAddress;
  onChange: (next: Pick<ShippingAddress, "state" | "postalCode">) => void;
}) {
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const valueRef = useRef(value);
  valueRef.current = value;

  const onState = useCallback((state: string) => {
    onChangeRef.current({ state, postalCode: valueRef.current.postalCode });
  }, []);

  const onPostal = useCallback((event: ChangeEvent<HTMLInputElement>) => {
    onChangeRef.current({ state: valueRef.current.state, postalCode: event.target.value });
  }, []);

  const regions = regionOptionsForCountry(countryIso);
  const regionLabel = regionFieldLabel(countryIso);
  const zipLabel = postalFieldLabel(countryIso);

  return (
    <div className="grid sm:grid-cols-2 gap-4">
      <div>
        <label className="block text-sm font-medium text-slate-700 mb-1">{regionLabel}</label>
        {regions ? (
          <RegionSelect
            countryIso={countryIso}
            state={value.state}
            regionLabel={regionLabel}
            onState={onState}
          />
        ) : (
          <RegionTextInput state={value.state} regionLabel={regionLabel} onState={onState} />
        )}
      </div>
      <LeadCaptureInput
        label={zipLabel}
        value={value.postalCode}
        onChange={onPostal}
        required
        autoComplete="postal-code"
        inputMode={postalInputMode(countryIso)}
        placeholder={postalPlaceholder(countryIso)}
      />
    </div>
  );
}

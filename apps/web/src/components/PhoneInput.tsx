"use client";

import { memo, useEffect, useRef, useState } from "react";
import {
  formatE164,
  orderedCountryDialCodes,
} from "@/lib/country-codes";

const COUNTRIES = orderedCountryDialCodes();
const SHARED_DIALS = new Set(
  COUNTRIES.filter((country) =>
    COUNTRIES.some((other) => other.iso !== country.iso && other.dial === country.dial)
  ).map((country) => country.dial)
);

function optionLabel(country: (typeof COUNTRIES)[number], compact: boolean): string {
  if (compact) return SHARED_DIALS.has(country.dial) ? `${country.dial} ${country.iso}` : country.dial;
  return `${country.dial} ${country.name}`;
}

const DialCodeSelect = memo(function DialCodeSelect({
  countryIso,
  onCountryChange,
  compact,
  disabled,
  invalid,
  selectClassName,
  allowedIsos,
  pinnedIsos,
}: {
  countryIso: string;
  onCountryChange: (iso: string) => void;
  compact: boolean;
  disabled: boolean;
  invalid: boolean;
  selectClassName: string;
  allowedIsos?: string[];
  pinnedIsos?: string[];
}) {
  const ordered = pinnedIsos?.length ? orderedCountryDialCodes(pinnedIsos) : COUNTRIES;
  const pool = allowedIsos?.length
    ? ordered.filter((country) => allowedIsos.includes(country.iso))
    : ordered;
  const selected = pool.find((c) => c.iso === countryIso) ?? pool[0];
  const options = pool.map((country) => (
    <option key={country.iso} value={country.iso} title={`${country.dial} ${country.name}`}>
      {pool.length === 1 ? country.dial : optionLabel(country, compact)}
    </option>
  ));
  const showPlaceholder = pool.length > 1 && !pinnedIsos?.length;
  return (
    <select
      value={selected?.iso ?? ""}
      onChange={(e) => onCountryChange(e.target.value)}
      aria-label="Country code"
      disabled={disabled || pool.length <= 1}
      title={selected ? `${selected.dial} ${selected.name}` : "Country code"}
      className={`${
        compact ? "w-[4.75rem]" : "w-[min(100%,11rem)]"
      } shrink-0 border border-slate-300 rounded-lg px-1.5 py-2 text-sm bg-white disabled:opacity-60 ${
        invalid ? "!border-red-500" : ""
      } ${selectClassName}`}
    >
      {showPlaceholder ? <option value="">{compact ? "" : "Country code"}</option> : null}
      {options}
    </select>
  );
});

interface PhoneInputProps {
  label?: string;
  countryIso: string;
  localNumber: string;
  onCountryChange: (iso: string) => void;
  onLocalNumberChange: (value: string) => void;
  required?: boolean;
  disabled?: boolean;
  /** Show only dial codes (e.g. +91); ISO added when dial is shared (+1 US / +1 CA). */
  compact?: boolean;
  /** Limit the country-code list. */
  allowedIsos?: string[];
  /** Pin these ISO codes at the top of the dial list (welcome popup uses IN, then US). */
  pinnedIsos?: string[];
  placeholder?: string;
  className?: string;
  selectClassName?: string;
  inputClassName?: string;
  invalid?: boolean;
  errorId?: string;
}

export const PhoneInput = memo(function PhoneInput({
  label = "Phone",
  countryIso,
  localNumber,
  onCountryChange,
  onLocalNumberChange,
  required = false,
  disabled = false,
  compact = false,
  allowedIsos,
  pinnedIsos,
  placeholder = "Phone number",
  className = "",
  selectClassName = "",
  inputClassName = "",
  invalid = false,
  errorId,
}: PhoneInputProps) {
  const [text, setText] = useState(localNumber);
  const focused = useRef(false);

  useEffect(() => {
    if (focused.current) return;
    setText(localNumber);
  }, [localNumber]);

  return (
    <div className={className}>
      {label ? <label className="block text-sm font-medium mb-1">{label}</label> : null}
      <div className="flex gap-2">
        <DialCodeSelect
          countryIso={countryIso}
          onCountryChange={onCountryChange}
          compact={compact}
          disabled={disabled}
          invalid={invalid}
          selectClassName={selectClassName}
          allowedIsos={allowedIsos}
          pinnedIsos={pinnedIsos}
        />
        <input
          type="tel"
          inputMode="tel"
          autoComplete="tel-national"
          value={text}
          onFocus={() => {
            focused.current = true;
          }}
          onBlur={() => {
            focused.current = false;
          }}
          onChange={(e) => {
            setText(e.target.value);
            onLocalNumberChange(e.target.value);
          }}
          placeholder={placeholder}
          required={required}
          disabled={disabled}
          aria-invalid={invalid || undefined}
          aria-describedby={errorId}
          className={`flex-1 min-w-0 border border-slate-300 rounded-lg px-3 py-2 disabled:opacity-60 ${
            invalid ? "!border-red-500 !ring-1 !ring-red-300" : ""
          } ${inputClassName}`}
        />
      </div>
    </div>
  );
});

export function buildPhoneValue(countryIso: string, localNumber: string): string {
  const country = COUNTRIES.find((c) => c.iso === countryIso);
  if (!country) {
    const digits = localNumber.replace(/\D/g, "");
    if (!digits) return "";
    return localNumber.trim().startsWith("+") ? `+${digits}` : digits;
  }
  return formatE164(country.dial, localNumber);
}

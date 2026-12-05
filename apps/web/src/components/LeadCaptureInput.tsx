"use client";

import { memo, useEffect, useRef, useState } from "react";

interface Props extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  onDebouncedChange?: (value: string) => void;
}

function asText(value: unknown): string {
  if (typeof value === "string") return value;
  if (typeof value === "number") return String(value);
  return "";
}

export const LeadCaptureInput = memo(function LeadCaptureInput({
  label,
  onDebouncedChange,
  onChange,
  onFocus,
  onBlur,
  value,
  ...props
}: Props) {
  const controlled = value !== undefined;
  const [text, setText] = useState(() => asText(value));
  const focused = useRef(false);

  useEffect(() => {
    if (!controlled || focused.current) return;
    setText(asText(value));
  }, [controlled, value]);

  return (
    <div>
      <label className="block text-sm font-medium text-slate-700 mb-1">{label}</label>
      <input
        className="w-full border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-accent"
        {...props}
        value={controlled ? text : value}
        onFocus={(e) => {
          focused.current = true;
          onFocus?.(e);
        }}
        onBlur={(e) => {
          focused.current = false;
          onBlur?.(e);
        }}
        onChange={(e) => {
          setText(e.target.value);
          onChange?.(e);
          onDebouncedChange?.(e.target.value);
        }}
      />
    </div>
  );
});

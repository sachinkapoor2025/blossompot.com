"use client";

import { useEffect, useState } from "react";
import { VALENTINE_DAY } from "@/lib/valentine-campaign";

function remaining(now: number) {
  const target = Date.parse(`${VALENTINE_DAY}T00:00:00-05:00`);
  const diff = Math.max(0, target - now);
  const days = Math.floor(diff / 86_400_000);
  const hours = Math.floor((diff % 86_400_000) / 3_600_000);
  const minutes = Math.floor((diff % 3_600_000) / 60_000);
  return { days, hours, minutes };
}

/** Countdown to Valentine's Day, 14 February 2027. */
export function ValentineCountdown() {
  const [parts, setParts] = useState(() => remaining(Date.now()));

  useEffect(() => {
    const timer = window.setInterval(() => setParts(remaining(Date.now())), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <div className="rounded-2xl border border-primary/15 bg-white px-4 py-4 text-center" aria-live="polite">
      <p className="text-sm font-semibold text-primary">Valentine&apos;s Day is Sunday, 14 February 2027</p>
      <p className="mt-2 text-2xl font-bold text-slate-900">
        {parts.days} days · {parts.hours} hours · {parts.minutes} minutes
      </p>
    </div>
  );
}

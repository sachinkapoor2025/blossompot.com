"use client";

import { memo, useMemo } from "react";
import { SHOPPING_COUNTRY_UNAVAILABLE_MESSAGE } from "@blossompot/shared";
import { isListedShoppingCountry } from "@/lib/gbo-delivery-countries";

type Country = { countryCode: string; countryName: string };

export const DeliveryCountrySelect = memo(function DeliveryCountrySelect({
  country,
  countries,
  onCountry,
  notice = "",
  showNotice = true,
  labelClassName = "block text-sm font-medium text-slate-700 mb-1",
  selectClassName = "w-full border border-slate-300 rounded-lg px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-accent",
}: {
  country: string;
  countries: readonly Country[];
  onCountry: (iso: string) => void;
  notice?: string;
  showNotice?: boolean;
  labelClassName?: string;
  selectClassName?: string;
}) {
  const listed = isListedShoppingCountry(country, countries);
  const options = useMemo(
    () =>
      countries.map((item) => (
        <option key={item.countryCode} value={item.countryCode}>
          {item.countryName}
        </option>
      )),
    [countries]
  );

  return (
    <div>
      <label className={labelClassName}>Country</label>
      <select
        value={listed ? country : ""}
        onChange={(e) => onCountry(e.target.value)}
        required
        autoComplete="country"
        aria-label="Country"
        className={selectClassName}
      >
        {!listed ? <option value="">Select a delivery country</option> : null}
        {options}
      </select>
      {showNotice && (notice || !listed) ? (
        <p className="mt-1 text-sm text-red-600">{notice || SHOPPING_COUNTRY_UNAVAILABLE_MESSAGE}</p>
      ) : null}
    </div>
  );
});

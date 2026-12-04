import type { CountryCode, MetadataJson } from "libphonenumber-js/core";

export type PhoneCountryValidation = { ok: true; e164: string } | { ok: false };

type PhoneCore = typeof import("libphonenumber-js/core");

let phoneCore: Promise<{
  parse: PhoneCore["parsePhoneNumberFromString"];
  metadata: MetadataJson;
}> | null = null;

function phoneMetadata(metadata: unknown): MetadataJson {
  if (metadata && typeof metadata === "object" && "default" in metadata) {
    const wrapped = metadata.default;
    if (wrapped && typeof wrapped === "object" && "countries" in wrapped) return wrapped as MetadataJson;
  }
  return metadata as MetadataJson;
}
function loadPhoneCore() {
  phoneCore ??= Promise.all([
    import("libphonenumber-js/core"),
    import("libphonenumber-js/metadata.min.json"),
  ]).then(([core, metadata]) => ({
    parse: core.parsePhoneNumberFromString,
    metadata: phoneMetadata(metadata),
  }));
  return phoneCore;
}

/**
 * The number must be valid for the country selected in the dial-code dropdown.
 * A leading + is parsed as an international number. Otherwise the selected
 * country is the default, so a national number does not need a calling code.
 * Phone metadata loads on the first check, not with the page.
 */
export async function validatePhoneForCountry(
  countryIso: string,
  rawInput: string
): Promise<PhoneCountryValidation> {
  const iso = countryIso.trim().toUpperCase();
  const input = rawInput.trim();
  if (!input || !/^[A-Z]{2}$/.test(iso)) return { ok: false };

  try {
    const { parse, metadata } = await loadPhoneCore();
    const parsed = parse(input, iso as CountryCode, metadata);
    if (!parsed?.isValid() || parsed.country !== iso) return { ok: false };
    return { ok: true, e164: parsed.number };
  } catch {
    return { ok: false };
  }
}

export function phoneCountryErrorMessage(countryIso: string): string {
  if (countryIso.trim().toUpperCase() === "US") {
    return "Please enter a valid US phone number or select the correct country.";
  }
  return "Please enter a valid phone number for the selected country.";
}

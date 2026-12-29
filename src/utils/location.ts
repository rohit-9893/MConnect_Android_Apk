import type {
  CoarseLocation,
  LocationSource,
  OwnerLocation,
} from "../types/mconnect";

export const POSTAL_CODE_REGEX = /^[A-Za-z0-9][A-Za-z0-9\- ]{1,10}[A-Za-z0-9]$/;

export interface LocationDraft {
  country: string;
  state: string;
  city: string;
  area: string;
  postalCode: string;
  latitude: number | null;
  longitude: number | null;
  source: LocationSource;
}

export interface ReverseGeocodeLike {
  country?: string | null;
  region?: string | null;
  city?: string | null;
  subregion?: string | null;
  district?: string | null;
  name?: string | null;
  street?: string | null;
  postalCode?: string | null;
}

export function createEmptyLocationDraft(): LocationDraft {
  return {
    country: "",
    state: "",
    city: "",
    area: "",
    postalCode: "",
    latitude: null,
    longitude: null,
    source: "manual",
  };
}

export function ownerLocationToDraft(
  loc?: OwnerLocation | CoarseLocation | null
): LocationDraft {
  if (!loc) return createEmptyLocationDraft();
  const isOwner = "source" in loc || "latitude" in loc || "postalCode" in loc;
  const owner = isOwner ? (loc as OwnerLocation) : null;
  return {
    country: loc.country || "",
    state: loc.state || "",
    city: loc.city || "",
    area: loc.area || "",
    postalCode: owner?.postalCode || "",
    latitude: typeof owner?.latitude === "number" ? owner.latitude : null,
    longitude: typeof owner?.longitude === "number" ? owner.longitude : null,
    source: owner?.source === "gps" ? "gps" : "manual",
  };
}

/**
 * When the user manually modifies any geographic text field (`country`, `state`,
 * `city`, or `area`) after GPS detection, clear stale coordinates and switch source
 * to `"manual"` so persisted coordinates never contradict the confirmed text.
 */
export function applyManualLocationFieldEdit(
  draft: LocationDraft,
  field: "country" | "state" | "city" | "area" | "postalCode",
  value: string
): LocationDraft {
  const isGeoField = field !== "postalCode";
  const prevValue = draft[field] || "";
  if (isGeoField && value !== prevValue) {
    return {
      ...draft,
      [field]: value,
      latitude: null,
      longitude: null,
      source: "manual",
    };
  }
  return {
    ...draft,
    [field]: value,
  };
}

export function mapReverseGeocodeToDraft(
  place: ReverseGeocodeLike | null | undefined,
  coords: { latitude: number; longitude: number }
): { draft: LocationDraft; incomplete: boolean } {
  const country = String(place?.country || "").trim();
  const state = String(place?.region || "").trim();
  const city = String(
    place?.city || place?.subregion || place?.district || ""
  ).trim();
  const rawArea = String(place?.district || place?.name || place?.street || "").trim();
  const area =
    rawArea && rawArea.toLowerCase() !== city.toLowerCase() ? rawArea : "";
  const postalCode = String(place?.postalCode || "").trim().toUpperCase();

  const incomplete = !country || !state || !city;

  return {
    draft: {
      country,
      state,
      city,
      area,
      postalCode,
      latitude: coords.latitude,
      longitude: coords.longitude,
      source: "gps",
    },
    incomplete,
  };
}

export function validateLocationDraft(
  draft: LocationDraft
): { error: string | null; value: OwnerLocation | null } {
  const country = draft.country.trim();
  const state = draft.state.trim();
  const city = draft.city.trim();
  const area = draft.area.trim();
  const postalCode = draft.postalCode.trim().toUpperCase();

  if (country.length < 2) {
    return { error: "Country (minimum 2 characters) zaroori hai.", value: null };
  }
  if (country.length > 80) {
    return { error: "Country 80 characters se zyada nahi ho sakta.", value: null };
  }
  if (state.length < 2) {
    return { error: "State (minimum 2 characters) zaroori hai.", value: null };
  }
  if (state.length > 80) {
    return { error: "State 80 characters se zyada nahi ho sakta.", value: null };
  }
  if (city.length < 2) {
    return { error: "City (minimum 2 characters) zaroori hai.", value: null };
  }
  if (city.length > 100) {
    return { error: "City 100 characters se zyada nahi ho sakta.", value: null };
  }
  if (area.length > 120) {
    return { error: "Area 120 characters se zyada nahi ho sakta.", value: null };
  }
  if (postalCode && !POSTAL_CODE_REGEX.test(postalCode)) {
    return {
      error: "Postal code 3-12 letters/digits ka valid code hona chahiye.",
      value: null,
    };
  }

  const hasLat = draft.latitude !== null && draft.latitude !== undefined;
  const hasLng = draft.longitude !== null && draft.longitude !== undefined;
  if (hasLat !== hasLng) {
    return {
      error: "Latitude aur longitude dono saath hone chahiye ya dono khali.",
      value: null,
    };
  }

  let lat: number | null = null;
  let lng: number | null = null;
  if (hasLat && hasLng) {
    if (
      typeof draft.latitude !== "number" ||
      !Number.isFinite(draft.latitude) ||
      draft.latitude < -90 ||
      draft.latitude > 90
    ) {
      return { error: "Latitude -90 se 90 ke beech hona chahiye.", value: null };
    }
    if (
      typeof draft.longitude !== "number" ||
      !Number.isFinite(draft.longitude) ||
      draft.longitude < -180 ||
      draft.longitude > 180
    ) {
      return {
        error: "Longitude -180 se 180 ke beech hona chahiye.",
        value: null,
      };
    }
    lat = Number(draft.latitude.toFixed(6));
    lng = Number(draft.longitude.toFixed(6));
  }

  return {
    error: null,
    value: {
      country,
      state,
      city,
      area,
      postalCode: postalCode || null,
      latitude: lat,
      longitude: lng,
      source: draft.source === "gps" && lat !== null && lng !== null ? "gps" : "manual",
    },
  };
}

export function extractCoarseLocation(
  location?: OwnerLocation | CoarseLocation | null
): CoarseLocation | null {
  if (!location) return null;
  const country = (location.country || "").trim();
  const state = (location.state || "").trim();
  const city = (location.city || "").trim();
  const area = (location.area || "").trim();
  if (!country && !state && !city && !area) return null;
  return { country, state, city, area };
}

/**
 * Formats a public-safe coarse location label (never includes postalCode or coordinates).
 * Falls back to legacy `kshetra` ONLY when structured location is absent.
 */
export function formatCoarseLocationLabel(
  location?: CoarseLocation | OwnerLocation | null,
  legacyKshetra?: string | null
): string {
  const coarse = extractCoarseLocation(location);
  if (coarse) {
    const parts = [coarse.area, coarse.city, coarse.state].filter(Boolean);
    if (parts.length > 0) return parts.join(", ");
    if (coarse.country) return coarse.country;
  }
  const kshetra = (legacyKshetra || "").trim();
  return kshetra || "";
}

/**
 * Short card badge label (Area or City or legacy Kshetra). Never fabricates values.
 */
export function formatShortLocationBadge(
  location?: CoarseLocation | OwnerLocation | null,
  legacyKshetra?: string | null
): string {
  const coarse = extractCoarseLocation(location);
  if (coarse) {
    return coarse.area || coarse.city || coarse.state || coarse.country || "";
  }
  return (legacyKshetra || "").trim();
}

export function hasCoarseLocationChanged(
  a?: CoarseLocation | OwnerLocation | null,
  b?: CoarseLocation | OwnerLocation | null
): boolean {
  const norm = (v?: string | null) => String(v || "").trim().toLowerCase();
  return (
    norm(a?.country) !== norm(b?.country) ||
    norm(a?.state) !== norm(b?.state) ||
    norm(a?.city) !== norm(b?.city) ||
    norm(a?.area) !== norm(b?.area)
  );
}

export function hasAnyOwnerLocationChanged(
  a?: OwnerLocation | null,
  b?: OwnerLocation | null
): boolean {
  if (hasCoarseLocationChanged(a, b)) return true;
  const normPostal = (v?: string | null) => String(v || "").trim().toUpperCase();
  if (normPostal(a?.postalCode) !== normPostal(b?.postalCode)) return true;
  if ((a?.latitude ?? null) !== (b?.latitude ?? null)) return true;
  if ((a?.longitude ?? null) !== (b?.longitude ?? null)) return true;
  if ((a?.source || "manual") !== (b?.source || "manual")) return true;
  return false;
}

export function classifyLocationError(
  kind:
    | "permission_denied"
    | "permission_blocked"
    | "services_disabled"
    | "timeout"
    | "network"
    | "geocode_failed"
    | "unknown"
): string {
  switch (kind) {
    case "permission_blocked":
      return "Location permission permanently deny ho gayi hai. App Settings se allow karein ya neeche manual location fill karein.";
    case "permission_denied":
      return "Location permission allow nahi ki gayi. Aap Retry kar sakte hain ya neeche manually location enter karein.";
    case "services_disabled":
      return "Phone ki GPS / Location service band hai. On karke Retry karein ya manual location enter karein.";
    case "timeout":
      return "Location detect hone mein zyada samay lag gaya. Retry karein ya neeche manually fill karein.";
    case "network":
      return "Internet issue ki wajah se address fetch nahi ho paaya. Coordinates mil chuke hain to manually city/state confirm karein.";
    case "geocode_failed":
      return "GPS coordinates mil gaye hain, lekin exact area/city auto-fill nahi hua. Kripya neeche details check karke confirm karein.";
    default:
      return "Current location detect nahi ho paayi. Kripya manually location enter karein.";
  }
}

export function isStaleAsyncRequest(requestId: number, currentId: number): boolean {
  return requestId !== currentId;
}

/**
 * Formats display label for MConnect Member ID (`MC-YYYY-XXXXXX`).
 * Never returns fake placeholders like `ABMM-IND`.
 */
export function formatMemberCodeDisplay(memberCode?: string | null): string {
  const code = String(memberCode || "").trim();
  return code || "";
}

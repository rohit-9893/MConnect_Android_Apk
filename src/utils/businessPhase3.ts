import type {
  BusinessDayHours,
  BusinessDayKey,
  BusinessHours,
  BusinessPayload,
  CommunityOffer,
  OwnerLocation,
  PublicCommunityOffer,
} from "../types/mconnect";
import {
  hasAnyOwnerLocationChanged,
  hasCoarseLocationChanged,
} from "./location";

export const BUSINESS_HOURS_TIMEZONE = "Asia/Kolkata" as const;

export const BUSINESS_DAYS: readonly BusinessDayKey[] = [
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
] as const;

export const DAY_LABELS: Record<BusinessDayKey, { short: string; full: string }> = {
  monday: { short: "Mon", full: "Monday" },
  tuesday: { short: "Tue", full: "Tuesday" },
  wednesday: { short: "Wed", full: "Wednesday" },
  thursday: { short: "Thu", full: "Thursday" },
  friday: { short: "Fri", full: "Friday" },
  saturday: { short: "Sat", full: "Saturday" },
  sunday: { short: "Sun", full: "Sunday" },
};

export const BUSINESS_HOURS_TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;
export const COUPON_CODE_REGEX = /^[A-Z0-9_-]{3,30}$/;

/** 48 half-hour time options (`00:00` .. `23:30`) for mobile-friendly pickers. */
export const TIME_PICKER_OPTIONS: readonly string[] = Array.from(
  { length: 48 },
  (_, i) => {
    const h = Math.floor(i / 2);
    const m = i % 2 === 0 ? "00" : "30";
    return `${String(h).padStart(2, "0")}:${m}`;
  }
);

export function createClosedDay(): BusinessDayHours {
  return { isClosed: true, openTime: null, closeTime: null };
}

export function createDefaultBusinessHours(
  openTime = "10:00",
  closeTime = "20:00"
): BusinessHours {
  return {
    timezone: BUSINESS_HOURS_TIMEZONE,
    days: {
      monday: { isClosed: false, openTime, closeTime },
      tuesday: { isClosed: false, openTime, closeTime },
      wednesday: { isClosed: false, openTime, closeTime },
      thursday: { isClosed: false, openTime, closeTime },
      friday: { isClosed: false, openTime, closeTime },
      saturday: { isClosed: false, openTime, closeTime },
      sunday: createClosedDay(),
    },
  };
}

export function createDefaultCommunityOffer(): CommunityOffer {
  return {
    enabled: false,
    title: "",
    description: "",
    discountPercent: null,
    couponCode: "",
  };
}

export function formatTime12Hour(hhmm?: string | null): string {
  if (!hhmm || !BUSINESS_HOURS_TIME_REGEX.test(hhmm)) return "";
  const [hStr, mStr] = hhmm.split(":");
  const h = Number(hStr);
  const suffix = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${mStr} ${suffix}`;
}

export function isOvernightWindow(
  openTime?: string | null,
  closeTime?: string | null
): boolean {
  if (
    !openTime ||
    !closeTime ||
    !BUSINESS_HOURS_TIME_REGEX.test(openTime) ||
    !BUSINESS_HOURS_TIME_REGEX.test(closeTime)
  ) {
    return false;
  }
  return closeTime < openTime;
}

export function formatDayHoursLabel(day?: BusinessDayHours | null): string {
  if (!day || day.isClosed) return "Closed";
  if (!day.openTime || !day.closeTime) return "Closed";
  const open = formatTime12Hour(day.openTime);
  const close = formatTime12Hour(day.closeTime);
  if (isOvernightWindow(day.openTime, day.closeTime)) {
    return `${open} – ${close} (Next day)`;
  }
  return `${open} – ${close}`;
}

export function getCurrentIstDayKey(now: Date = new Date()): BusinessDayKey {
  try {
    const weekday = new Intl.DateTimeFormat("en-US", {
      timeZone: BUSINESS_HOURS_TIMEZONE,
      weekday: "long",
    })
      .format(now)
      .toLowerCase() as BusinessDayKey;
    if (BUSINESS_DAYS.includes(weekday)) return weekday;
  } catch {
    // Fallback using fixed UTC+05:30 offset if Intl timezone data is unavailable
  }
  const istMs = now.getTime() + (5 * 60 + 30) * 60 * 1000;
  const jsDay = new Date(istMs).getUTCDay(); // 0=Sun..6=Sat
  const map: BusinessDayKey[] = [
    "sunday",
    "monday",
    "tuesday",
    "wednesday",
    "thursday",
    "friday",
    "saturday",
  ];
  return map[jsDay] || "monday";
}

/**
 * Returns compact single-line summary for directory cards, or `null` when hours
 * are missing (never interprets missing hours as Closed).
 */
export function summarizeBusinessHoursCompact(
  hours?: BusinessHours | null,
  now: Date = new Date()
): { label: string; isClosedToday: boolean } | null {
  if (!hours || !hours.days) return null;
  const todayKey = getCurrentIstDayKey(now);
  const today = hours.days[todayKey];
  if (!today || today.isClosed) {
    return {
      label: `${DAY_LABELS[todayKey].short}: Closed`,
      isClosedToday: true,
    };
  }
  return {
    label: `${DAY_LABELS[todayKey].short}: ${formatDayHoursLabel(today)}`,
    isClosedToday: false,
  };
}

export function normalizeCouponCode(raw?: string | null): string {
  return String(raw || "")
    .replace(/[\u0000-\u001F\u007F]/g, "")
    .trim()
    .toUpperCase();
}

export function validateBusinessHours(hours?: BusinessHours | null): string | null {
  if (!hours) return null;
  if (hours.timezone !== BUSINESS_HOURS_TIMEZONE) {
    return `Timezone must be ${BUSINESS_HOURS_TIMEZONE}.`;
  }
  for (const day of BUSINESS_DAYS) {
    const entry = hours.days?.[day];
    if (!entry) {
      return `${DAY_LABELS[day].full} schedule is required.`;
    }
    if (entry.isClosed) {
      if (entry.openTime !== null || entry.closeTime !== null) {
        return `${DAY_LABELS[day].full} closed day must not have opening/closing times.`;
      }
      continue;
    }
    if (!entry.openTime || !BUSINESS_HOURS_TIME_REGEX.test(entry.openTime)) {
      return `${DAY_LABELS[day].full}: valid opening time (HH:mm) select karein.`;
    }
    if (!entry.closeTime || !BUSINESS_HOURS_TIME_REGEX.test(entry.closeTime)) {
      return `${DAY_LABELS[day].full}: valid closing time (HH:mm) select karein.`;
    }
    if (entry.openTime === entry.closeTime) {
      return `${DAY_LABELS[day].full}: opening aur closing time identical nahi ho sakte.`;
    }
  }
  return null;
}

export function validateCommunityOffer(input: {
  enabled: boolean;
  title: string;
  description: string;
  discountPercentText: string;
  couponCode: string;
}): { error: string | null; parsed?: CommunityOffer } {
  const title = input.title.trim();
  const description = input.description.trim();
  const couponCode = normalizeCouponCode(input.couponCode);
  const rawPct = input.discountPercentText.trim();

  if (title.length > 80) {
    return { error: "Offer title 80 characters se zyada nahi ho sakta." };
  }
  if (input.enabled && title.length < 2) {
    return {
      error: "Community offer enable karne ke liye kam se kam 2 characters ka title zaroori hai.",
    };
  }
  if (description.length > 300) {
    return { error: "Offer description 300 characters se zyada nahi ho sakta." };
  }

  let discountPercent: number | null = null;
  if (rawPct.length > 0) {
    if (!/^\d+$/.test(rawPct)) {
      return { error: "Discount percentage sirf 1–100 ke beech integer ho sakta hai." };
    }
    const parsed = Number(rawPct);
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > 100) {
      return { error: "Discount percentage 1 se 100 ke beech hona chahiye." };
    }
    discountPercent = parsed;
  }

  if (couponCode.length > 0 && !COUPON_CODE_REGEX.test(couponCode)) {
    return {
      error:
        "Coupon code 3–30 characters ka hona chahiye (sirf A-Z, 0-9, hyphen ya underscore).",
    };
  }

  return {
    error: null,
    parsed: {
      enabled: Boolean(input.enabled),
      title,
      description,
      discountPercent,
      couponCode,
    },
  };
}

export function formatOfferBadgeText(
  offer?: PublicCommunityOffer | null
): string {
  if (!offer || offer.enabled !== true) return "";
  if (typeof offer.discountPercent === "number") {
    return `${offer.discountPercent}% OFF · ${offer.title}`;
  }
  return offer.title;
}

export function areBusinessHoursEqual(
  a?: BusinessHours | null,
  b?: BusinessHours | null
): boolean {
  if (!a && !b) return true;
  if (!a || !b) return false;
  if (a.timezone !== b.timezone) return false;
  return BUSINESS_DAYS.every((day) => {
    const da = a.days[day];
    const db = b.days[day];
    return (
      Boolean(da?.isClosed) === Boolean(db?.isClosed) &&
      (da?.openTime ?? null) === (db?.openTime ?? null) &&
      (da?.closeTime ?? null) === (db?.closeTime ?? null)
    );
  });
}

export function areCommunityOffersEqual(
  a?: CommunityOffer | null,
  b?: CommunityOffer | null
): boolean {
  const na = a || createDefaultCommunityOffer();
  const nb = b || createDefaultCommunityOffer();
  return (
    Boolean(na.enabled) === Boolean(nb.enabled) &&
    (na.title || "") === (nb.title || "") &&
    (na.description || "") === (nb.description || "") &&
    (na.discountPercent ?? null) === (nb.discountPercent ?? null) &&
    (na.couponCode || "") === (nb.couponCode || "")
  );
}

function normalizeProductsKey(arr?: string[]): string {
  if (!Array.isArray(arr)) return "";
  return Array.from(
    new Set(arr.map((s) => s.trim().toLowerCase()).filter(Boolean))
  )
    .sort()
    .join("|");
}

/**
 * Computes a minimal PATCH payload when editing an existing business so unchanged
 * major fields (`name`, `category`, `address`, `products`, `website`, `mapUrl`)
 * are NEVER unnecessarily resubmitted during minor edits (hours/offers/description/etc.).
 */
export function buildBusinessUpdateDiff(
  original: BusinessPayload,
  next: BusinessPayload
): { patch: Partial<BusinessPayload>; majorChanged: boolean } {
  const patch: Partial<BusinessPayload> = {};
  let majorChanged = false;

  if (next.name !== original.name) {
    patch.name = next.name;
    majorChanged = true;
  }
  if ((next.designation ?? "") !== (original.designation ?? "")) {
    patch.designation = next.designation ?? "";
  }
  if (next.category !== original.category) {
    patch.category = next.category;
    majorChanged = true;
  }
  if ((next.kshetra ?? "") !== (original.kshetra ?? "")) {
    patch.kshetra = next.kshetra;
  }
  if (next.location !== undefined) {
    const origLoc = (original.location as OwnerLocation | null | undefined) ?? null;
    const nextLoc = next.location;
    if (hasAnyOwnerLocationChanged(origLoc, nextLoc)) {
      patch.location = nextLoc;
      if (hasCoarseLocationChanged(origLoc, nextLoc)) {
        majorChanged = true;
      }
    }
  }
  if ((next.description ?? "") !== (original.description ?? "")) {
    patch.description = next.description ?? "";
  }
  if ((next.address ?? "") !== (original.address ?? "")) {
    patch.address = next.address ?? "";
    majorChanged = true;
  }
  if ((next.mapUrl ?? "") !== (original.mapUrl ?? "")) {
    patch.mapUrl = next.mapUrl ?? "";
    majorChanged = true;
  }
  if ((next.website ?? "") !== (original.website ?? "")) {
    patch.website = next.website ?? "";
    majorChanged = true;
  }
  if ((next.logoUrl ?? "") !== (original.logoUrl ?? "")) {
    patch.logoUrl = next.logoUrl ?? "";
  }
  if (normalizeProductsKey(next.products) !== normalizeProductsKey(original.products)) {
    patch.products = next.products ?? [];
    majorChanged = true;
  }
  if ((next.businessPhone ?? null) !== (original.businessPhone ?? null)) {
    patch.businessPhone = next.businessPhone ?? null;
  }
  if ((next.whatsappNumber ?? null) !== (original.whatsappNumber ?? null)) {
    patch.whatsappNumber = next.whatsappNumber ?? null;
  }

  const origVis = original.visibility || {};
  const nextVis = next.visibility || {};
  const visPatch: Partial<NonNullable<BusinessPayload["visibility"]>> = {};
  if (
    nextVis.showAddress !== undefined &&
    Boolean(nextVis.showAddress) !== Boolean(origVis.showAddress)
  ) {
    visPatch.showAddress = Boolean(nextVis.showAddress);
  }
  if (
    nextVis.showBusinessPhone !== undefined &&
    Boolean(nextVis.showBusinessPhone) !== Boolean(origVis.showBusinessPhone)
  ) {
    visPatch.showBusinessPhone = Boolean(nextVis.showBusinessPhone);
  }
  if (
    nextVis.showWhatsappNumber !== undefined &&
    Boolean(nextVis.showWhatsappNumber) !== Boolean(origVis.showWhatsappNumber)
  ) {
    visPatch.showWhatsappNumber = Boolean(nextVis.showWhatsappNumber);
  }
  if (Object.keys(visPatch).length > 0) {
    patch.visibility = visPatch;
  }

  if (next.businessHours !== undefined) {
    const origHours = original.businessHours as BusinessHours | null | undefined;
    const nextHours = next.businessHours as BusinessHours;
    if (!areBusinessHoursEqual(origHours, nextHours)) {
      patch.businessHours = nextHours;
    }
  }

  if (next.communityOffer !== undefined) {
    const origOffer = original.communityOffer as CommunityOffer | undefined;
    const nextOffer = next.communityOffer as CommunityOffer;
    if (!areCommunityOffersEqual(origOffer, nextOffer)) {
      patch.communityOffer = nextOffer;
    }
  }

  return { patch, majorChanged };
}

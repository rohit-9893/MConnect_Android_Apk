import type {
  Member,
  MemberProfilePayload,
  MemberVisibility,
  OwnerLocation,
  Shop,
} from "../types/mconnect";
import { formatCoarseLocationLabel } from "./location";

export interface BuildMemberProfileInput {
  fullName: string;
  gotra: string;
  kshetra?: string;
  location?: OwnerLocation | null;
  mobile?: string | null;
  profilePhoto?: string;
  homeAddress?: string;
  homeMapUrl?: string;
  showMobile: boolean;
  showProfilePhoto: boolean;
  existingVisibility?: Partial<MemberVisibility>;
}

export type CardBusinessSourceKind = "registered" | "legacy" | "none";

export interface ResolvedCardBusinessDisplay {
  sourceKind: CardBusinessSourceKind;
  hasBusinessInfo: boolean;
  businessId: string;
  businessName: string;
  designation: string;
  category: string;
  businessAddress: string;
  businessMapUrl: string;
  website: string;
  products: string[];
  businessPhone: string;
  whatsappNumber: string;
}

export interface AllowlistedShareCardPayload {
  name: string;
  gotra: string;
  kshetra: string;
  locationLabel: string;
  memberCode: string;
  abmmId: string;
  email: string;
  mobile: string;
  profilePhoto: string;
  businessSource: CardBusinessSourceKind;
  businessName: string;
  designation: string;
  category: string;
  businessAddress: string;
  website: string;
  businessPhone: string;
  whatsappNumber: string;
  products: string[];
}

export function formatIndianMobileDisplay(mobile?: string | null): string {
  const raw = String(mobile || "").trim();
  if (!raw) return "";
  const digits = raw.replace(/\D/g, "");
  if (digits.length === 10) {
    return `+91 ${digits}`;
  }
  if (digits.length === 11 && digits.startsWith("0")) {
    return `+91 ${digits.slice(1)}`;
  }
  if (digits.length === 12 && digits.startsWith("91")) {
    return `+91 ${digits.slice(2)}`;
  }
  return raw;
}

/**
 * Builds the personal Sadasya profile create/update payload.
 * Intentionally omits `business` so personal onboarding never overwrites or duplicates business data,
 * and forces `showHomeAddress: false` while preserving unrelated existing visibility flags.
 */
export function buildMemberProfilePayload(
  input: BuildMemberProfileInput
): MemberProfilePayload {
  const mobileDigits = String(input.mobile || "")
    .replace(/\D/g, "")
    .slice(-10);

  const visibility: MemberProfilePayload["visibility"] = {
    showMobile: Boolean(input.showMobile),
    showHomeAddress: false,
    showProfilePhoto: Boolean(input.showProfilePhoto),
  };

  if (input.existingVisibility?.showBusinessInfo !== undefined) {
    visibility.showBusinessInfo = Boolean(
      input.existingVisibility.showBusinessInfo
    );
  }

  const payload: MemberProfilePayload = {
    fullName: input.fullName.trim(),
    gotra: input.gotra.trim(),
    mobile: mobileDigits.length === 10 ? mobileDigits : null,
    profilePhoto: (input.profilePhoto || "").trim(),
    homeAddress: (input.homeAddress || "").trim(),
    homeMapUrl: (input.homeMapUrl || "").trim(),
    visibility,
  };

  if (input.location) {
    payload.location = input.location;
  } else if (input.kshetra) {
    payload.kshetra = input.kshetra;
  }

  // Never submit `memberCode` or manual `abmmId` from member create/update forms.
  return payload;
}

export function isEligibleRegisteredBusiness(
  shop?: Shop | null
): shop is Shop {
  return Boolean(
    shop && shop.approvalStatus === "approved" && shop.isActive !== false
  );
}

/**
 * Filters owner's businesses to eligible approved, active, non-archived listings
 * in deterministic order (`isPrimary` first, then oldest `createdAt`, then `id`).
 */
export function getEligibleLinkedBusinesses(shops: Shop[] = []): Shop[] {
  return [...shops]
    .filter(isEligibleRegisteredBusiness)
    .sort((a, b) => {
      if (Boolean(a.isPrimary) !== Boolean(b.isPrimary)) {
        return a.isPrimary ? -1 : 1;
      }
      const timeCompare = (a.createdAt || "").localeCompare(b.createdAt || "");
      if (timeCompare !== 0) return timeCompare;
      return a.id.localeCompare(b.id);
    });
}

export function selectLinkedBusinessForCard(
  eligibleBusinesses: Shop[],
  previewBusinessId?: string | null
): Shop | null {
  if (!Array.isArray(eligibleBusinesses) || eligibleBusinesses.length === 0) {
    return null;
  }

  if (previewBusinessId) {
    const matched = eligibleBusinesses.find((b) => b.id === previewBusinessId);
    if (matched) return matched;
  }

  return (
    eligibleBusinesses.find((b) => b.isPrimary === true) ??
    eligibleBusinesses[0] ??
    null
  );
}

export function isMemberMobileVisible(member: Partial<Member> = {}): boolean {
  const hasNumber = Boolean(String(member.mobile || "").trim());
  if (!hasNumber) return false;
  if (member.visibility === undefined) {
    return true;
  }
  return Boolean(member.visibility.showMobile);
}

export function resolveCardBusinessDisplay(
  member: Partial<Member> = {},
  linkedBusiness?: Shop | null
): ResolvedCardBusinessDisplay {
  if (isEligibleRegisteredBusiness(linkedBusiness)) {
    const showAddress = linkedBusiness.visibility?.showAddress !== false;
    const showPhone = Boolean(linkedBusiness.visibility?.showBusinessPhone);
    const showWhatsapp = Boolean(linkedBusiness.visibility?.showWhatsappNumber);
    const products = Array.isArray(linkedBusiness.products)
      ? linkedBusiness.products.filter(Boolean)
      : [];

    return {
      sourceKind: "registered",
      hasBusinessInfo: true,
      businessId: linkedBusiness.id,
      businessName: (linkedBusiness.name || "").trim(),
      designation: (linkedBusiness.designation || "").trim(),
      category: (linkedBusiness.category || "").trim(),
      businessAddress: showAddress ? (linkedBusiness.address || "").trim() : "",
      businessMapUrl: showAddress ? (linkedBusiness.mapUrl || "").trim() : "",
      website: (linkedBusiness.website || "").trim(),
      products,
      businessPhone: showPhone ? (linkedBusiness.mobile || "").trim() : "",
      whatsappNumber: showWhatsapp
        ? (linkedBusiness.whatsappNumber || "").trim()
        : "",
    };
  }

  const showLegacyBusiness = member.visibility?.showBusinessInfo !== false;
  const legacyProducts = Array.isArray(member.products)
    ? member.products.filter(Boolean)
    : [];
  const legacyName = (member.businessName || "").trim();
  const legacyDesignation = (member.designation || "").trim();
  const legacyCategory = (member.category || "").trim();
  const legacyAddress = (member.businessAddress || "").trim();
  const legacyMapUrl = (member.businessMapUrl || "").trim();
  const legacyWebsite = (member.website || "").trim();

  const hasLegacyFields = Boolean(
    legacyName ||
      legacyDesignation ||
      legacyCategory ||
      legacyAddress ||
      legacyMapUrl ||
      legacyWebsite ||
      legacyProducts.length > 0
  );

  if (showLegacyBusiness && hasLegacyFields) {
    return {
      sourceKind: "legacy",
      hasBusinessInfo: true,
      businessId: "",
      businessName: legacyName,
      designation: legacyDesignation,
      category: legacyCategory,
      // Strictly read businessAddress/businessMapUrl only — never fall back to private home info.
      businessAddress: legacyAddress,
      businessMapUrl: legacyMapUrl,
      website: legacyWebsite,
      products: legacyProducts,
      businessPhone: "",
      whatsappNumber: "",
    };
  }

  return {
    sourceKind: "none",
    hasBusinessInfo: false,
    businessId: "",
    businessName: "",
    designation: "",
    category: "",
    businessAddress: "",
    businessMapUrl: "",
    website: "",
    products: [],
    businessPhone: "",
    whatsappNumber: "",
  };
}

/**
 * Constructs an explicit allowlisted payload for shareable cards, QR codes, vCards, and WhatsApp.
 * Private `homeAddress` and `homeMapUrl` are NEVER read or emitted regardless of any client toggle.
 */
export function buildAllowlistedSharePayload(
  member: Partial<Member> = {},
  linkedBusiness?: Shop | null
): AllowlistedShareCardPayload {
  const businessDisplay = resolveCardBusinessDisplay(member, linkedBusiness);
  const showPhoto = member.visibility?.showProfilePhoto !== false;
  const locationLabel = formatCoarseLocationLabel(member.location, member.kshetra);

  return {
    name: (member.name || "").trim() || "MConnect Member",
    gotra: (member.gotra || "").trim(),
    kshetra: (member.kshetra || "").trim(),
    locationLabel,
    memberCode: (member.memberCode || "").trim(),
    abmmId: (member.abmmId || "").trim(),
    email: (member.email || "").trim(),
    mobile: isMemberMobileVisible(member) ? (member.mobile || "").trim() : "",
    profilePhoto: showPhoto ? (member.profilePhoto || "").trim() : "",
    businessSource: businessDisplay.sourceKind,
    businessName: businessDisplay.businessName,
    designation: businessDisplay.designation,
    category: businessDisplay.category,
    businessAddress: businessDisplay.businessAddress,
    website: businessDisplay.website,
    businessPhone: businessDisplay.businessPhone,
    whatsappNumber: businessDisplay.whatsappNumber,
    products: [...businessDisplay.products],
  };
}

export function formatAllowlistedVcfContent(
  member: Partial<Member> = {},
  linkedBusiness?: Shop | null
): string {
  const share = buildAllowlistedSharePayload(member, linkedBusiness);
  const personalPhone = formatIndianMobileDisplay(share.mobile);
  const workPhone = formatIndianMobileDisplay(share.businessPhone);
  const noteParts = [
    share.memberCode ? `MConnect ID: ${share.memberCode}` : "",
    share.abmmId ? `ABMM ID: ${share.abmmId}` : "",
    share.gotra ? `Gotra: ${share.gotra}` : "",
    share.locationLabel ? `Location: ${share.locationLabel}` : "",
  ].filter(Boolean);

  const lines = [
    "BEGIN:VCARD",
    "VERSION:3.0",
    `FN:${share.name}`,
    share.businessName ? `ORG:${share.businessName}` : "",
    share.designation ? `TITLE:${share.designation}` : "",
    personalPhone ? `TEL;TYPE=CELL:${personalPhone}` : "",
    workPhone && workPhone !== personalPhone
      ? `TEL;TYPE=WORK:${workPhone}`
      : "",
    share.email ? `EMAIL:${share.email}` : "",
    share.website ? `URL:${share.website}` : "",
    share.businessAddress
      ? `ADR;TYPE=WORK:;;${share.businessAddress};;;India`
      : "",
    noteParts.length > 0 ? `NOTE:${noteParts.join(" | ")}` : "",
    "END:VCARD",
  ].filter(Boolean);

  return lines.join("\n");
}

export function formatAllowlistedShareMessage(
  member: Partial<Member> = {},
  linkedBusiness?: Shop | null
): string {
  const share = buildAllowlistedSharePayload(member, linkedBusiness);
  const visiblePhone =
    formatIndianMobileDisplay(share.mobile) ||
    formatIndianMobileDisplay(share.businessPhone);

  return [
    "*MConnect Smart Digital Card*",
    `Name: ${share.name}`,
    share.memberCode ? `MConnect ID: ${share.memberCode}` : "",
    share.gotra ? `Gotra: ${share.gotra}` : "",
    share.locationLabel ? `Location: ${share.locationLabel}` : "",
    share.abmmId ? `ABMM ID (Legacy): ${share.abmmId}` : "",
    share.businessName ? `Business: ${share.businessName}` : "",
    share.designation ? `Role: ${share.designation}` : "",
    visiblePhone ? `Contact: ${visiblePhone}` : "",
    share.businessAddress ? `Business Address: ${share.businessAddress}` : "",
    share.website ? `Website: ${share.website}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

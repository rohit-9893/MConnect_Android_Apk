import assert from "node:assert/strict";
import test from "node:test";
import {
  buildAllowlistedSharePayload,
  buildMemberProfilePayload,
  formatAllowlistedShareMessage,
  formatAllowlistedVcfContent,
  getEligibleLinkedBusinesses,
  isMemberMobileVisible,
  resolveCardBusinessDisplay,
  selectLinkedBusinessForCard,
} from "../cardPrivacy.ts";

const SECRET_HOME_ADDRESS = "42 Private Home Lane, Indore";
const SECRET_HOME_MAP = "https://maps.google.com/?q=22.7196,75.8577";

function makePersonalMember(overrides = {}) {
  return {
    id: "mem-1",
    name: "Rajat Laddha",
    gotra: "Laddha",
    mobile: "9826099881",
    email: "rajat@example.com",
    kshetra: "Annapurna",
    abmmId: "ABMM-IND-99",
    homeAddress: SECRET_HOME_ADDRESS,
    homeMapUrl: SECRET_HOME_MAP,
    profilePhoto: "https://example.com/avatar.jpg",
    businessName: "",
    designation: "",
    category: "",
    businessAddress: "",
    businessMapUrl: "",
    website: "",
    products: [],
    cardTheme: "royal-gold-navy",
    verified: true,
    visibility: {
      showMobile: false,
      showHomeAddress: false,
      showBusinessInfo: true,
      showProfilePhoto: true,
    },
    ...overrides,
  };
}

function makeShop(overrides = {}) {
  return {
    id: "biz-1",
    name: "Laddha Textiles",
    designation: "Founder",
    category: "Textiles & Garments",
    kshetra: "Annapurna",
    description: "Wholesale fabrics",
    address: "Shop 24, MT Cloth Market",
    mapUrl: "https://maps.google.com/?q=MT+Cloth+Market",
    website: "https://laddhatextiles.example",
    logoUrl: "",
    products: ["Silk Sarees", "Handloom"],
    mobile: "9826011122",
    whatsappNumber: "9826011133",
    ownerName: "Rajat Laddha",
    isPrimary: false,
    isActive: true,
    approvalStatus: "approved",
    visibility: {
      showBusinessPhone: true,
      showWhatsappNumber: true,
      showAddress: true,
    },
    createdAt: "2026-12-28T10:00:00.000Z",
    ...overrides,
  };
}

test("buildMemberProfilePayload omits business, abmmId, and memberCode and enforces showHomeAddress=false", () => {
  const createPayload = buildMemberProfilePayload({
    fullName: "Test Member",
    gotra: "Somani",
    location: {
      country: "India",
      state: "Madhya Pradesh",
      city: "Indore",
      area: "Annapurna",
      postalCode: "452009",
      latitude: 22.6951,
      longitude: 75.8398,
      source: "gps",
    },
    mobile: "9826012345",
    profilePhoto: "",
    homeAddress: SECRET_HOME_ADDRESS,
    homeMapUrl: SECRET_HOME_MAP,
    showMobile: false,
    showProfilePhoto: true,
  });

  assert.equal("business" in createPayload, false);
  assert.equal("abmmId" in createPayload, false);
  assert.equal("memberCode" in createPayload, false);
  assert.equal(createPayload.mobile, "9826012345");
  assert.equal(createPayload.location?.city, "Indore");
  assert.equal(createPayload.homeAddress, SECRET_HOME_ADDRESS);
  assert.equal(createPayload.visibility?.showHomeAddress, false);
  assert.equal("showBusinessInfo" in (createPayload.visibility || {}), false);
});

test("buildMemberProfilePayload preserves existing visibility.showBusinessInfo and legacy kshetra without abmmId", () => {
  const editPayload = buildMemberProfilePayload({
    fullName: "Legacy Member",
    gotra: "Laddha",
    kshetra: "Bijasan",
    mobile: "",
    homeAddress: SECRET_HOME_ADDRESS,
    homeMapUrl: SECRET_HOME_MAP,
    showMobile: true,
    showProfilePhoto: false,
    existingVisibility: {
      showMobile: false,
      showHomeAddress: true,
      showBusinessInfo: false,
      showProfilePhoto: true,
    },
  });

  assert.equal("business" in editPayload, false);
  assert.equal("abmmId" in editPayload, false);
  assert.equal("memberCode" in editPayload, false);
  assert.equal(editPayload.kshetra, "Bijasan");
  assert.equal(editPayload.mobile, null);
  assert.equal(editPayload.visibility?.showHomeAddress, false);
  assert.equal(editPayload.visibility?.showBusinessInfo, false);
  assert.equal(editPayload.visibility?.showProfilePhoto, false);
  assert.equal(editPayload.visibility?.showMobile, true);
});

test("private homeAddress and homeMapUrl NEVER enter share payloads, vCards, or WhatsApp text even when showHomeAddress=true", () => {
  const member = makePersonalMember({
    visibility: {
      showMobile: false,
      showHomeAddress: true,
      showBusinessInfo: true,
      showProfilePhoto: false,
    },
  });

  const sharePayload = buildAllowlistedSharePayload(member, null);
  const vcf = formatAllowlistedVcfContent(member, null);
  const whatsapp = formatAllowlistedShareMessage(member, null);

  assert.equal("homeAddress" in sharePayload, false);
  assert.equal("homeMapUrl" in sharePayload, false);
  assert.equal(sharePayload.businessAddress, "");
  assert.equal(sharePayload.mobile, "");
  assert.equal(sharePayload.profilePhoto, "");
  assert.equal(isMemberMobileVisible(member), false);

  assert.equal(vcf.includes(SECRET_HOME_ADDRESS), false);
  assert.equal(vcf.includes(SECRET_HOME_MAP), false);
  assert.equal(vcf.includes("ADR;TYPE=WORK"), false);
  assert.equal(vcf.includes("9826099881"), false);

  assert.equal(whatsapp.includes(SECRET_HOME_ADDRESS), false);
  assert.equal(whatsapp.includes(SECRET_HOME_MAP), false);
  assert.equal(whatsapp.includes("9826099881"), false);
});

test("personal card works cleanly without any registered business and preserves allowlisted identity", () => {
  const member = makePersonalMember({
    visibility: {
      showMobile: true,
      showHomeAddress: false,
      showBusinessInfo: true,
      showProfilePhoto: true,
    },
  });

  const display = resolveCardBusinessDisplay(member, null);
  const vcf = formatAllowlistedVcfContent(member, null);
  const whatsapp = formatAllowlistedShareMessage(member, null);

  assert.equal(display.sourceKind, "none");
  assert.equal(display.hasBusinessInfo, false);
  assert.match(vcf, /FN:Rajat Laddha/);
  assert.match(vcf, /TEL;TYPE=CELL:\+91 9826099881/);
  assert.equal(vcf.includes(SECRET_HOME_ADDRESS), false);
  assert.match(whatsapp, /Name: Rajat Laddha/);
  assert.equal(whatsapp.includes("Business:"), false);
});

test("linked businesses filter excludes pending, rejected, and archived shops and prefers isPrimary or deterministic fallback", () => {
  const pending = makeShop({ id: "biz-p", name: "Pending Shop", approvalStatus: "pending", isPrimary: true });
  const rejected = makeShop({ id: "biz-r", name: "Rejected Shop", approvalStatus: "rejected", isPrimary: true });
  const archived = makeShop({ id: "biz-a", name: "Archived Shop", approvalStatus: "approved", isActive: false, isPrimary: true });
  const approved2 = makeShop({ id: "biz-2", name: "Second Shop", approvalStatus: "approved", isPrimary: false, createdAt: "2026-12-28T11:00:00.000Z" });
  const approved1 = makeShop({ id: "biz-1", name: "First Shop", approvalStatus: "approved", isPrimary: false, createdAt: "2026-12-28T09:00:00.000Z" });
  const primary = makeShop({ id: "biz-3", name: "Primary Shop", approvalStatus: "approved", isPrimary: true, createdAt: "2026-12-28T12:00:00.000Z" });

  const eligible = getEligibleLinkedBusinesses([pending, rejected, archived, approved2, approved1, primary]);
  assert.deepEqual(
    eligible.map((b) => b.id),
    ["biz-3", "biz-1", "biz-2"]
  );

  assert.equal(selectLinkedBusinessForCard(eligible)?.id, "biz-3");
  assert.equal(selectLinkedBusinessForCard(eligible, "biz-2")?.id, "biz-2");
  assert.equal(selectLinkedBusinessForCard([approved2, approved1])?.id, "biz-2");
  assert.equal(selectLinkedBusinessForCard(eligible, "biz-p")?.id, "biz-3");

  const noneEligible = getEligibleLinkedBusinesses([pending, rejected, archived]);
  assert.equal(noneEligible.length, 0);
  assert.equal(selectLinkedBusinessForCard(noneEligible), null);
});

test("linked approved business respects visibility toggles and never falls back to homeAddress when address is hidden", () => {
  const member = makePersonalMember();
  const hiddenAddressShop = makeShop({
    id: "biz-hidden",
    name: "Private Location Shop",
    visibility: {
      showBusinessPhone: true,
      showWhatsappNumber: false,
      showAddress: false,
    },
  });

  const display = resolveCardBusinessDisplay(member, hiddenAddressShop);
  const vcf = formatAllowlistedVcfContent(member, hiddenAddressShop);
  const whatsapp = formatAllowlistedShareMessage(member, hiddenAddressShop);

  assert.equal(display.sourceKind, "registered");
  assert.equal(display.businessName, "Private Location Shop");
  assert.equal(display.businessAddress, "");
  assert.equal(display.businessMapUrl, "");
  assert.equal(display.businessPhone, "9826011122");
  assert.equal(display.whatsappNumber, "");

  assert.equal(vcf.includes("ORG:Private Location Shop"), true);
  assert.equal(vcf.includes("TEL;TYPE=WORK:+91 9826011122"), true);
  assert.equal(vcf.includes("ADR;TYPE=WORK"), false);
  assert.equal(vcf.includes(SECRET_HOME_ADDRESS), false);
  assert.equal(whatsapp.includes(SECRET_HOME_ADDRESS), false);
});

test("legacy member.business preserves display cleanly without registered status and never uses homeAddress", () => {
  const member = makePersonalMember({
    businessName: "Legacy Trading",
    designation: "Proprietor",
    businessAddress: "",
    businessMapUrl: "",
  });

  const display = resolveCardBusinessDisplay(member, null);
  const vcf = formatAllowlistedVcfContent(member, null);

  assert.equal(display.sourceKind, "legacy");
  assert.equal(display.businessName, "Legacy Trading");
  assert.equal(display.businessAddress, "");
  assert.equal(display.businessMapUrl, "");
  assert.equal(vcf.includes("ORG:Legacy Trading"), true);
  assert.equal(vcf.includes(SECRET_HOME_ADDRESS), false);
  assert.equal(vcf.includes(SECRET_HOME_MAP), false);
});

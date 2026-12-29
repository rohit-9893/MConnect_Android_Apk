import assert from "node:assert/strict";
import test from "node:test";
import {
  buildBusinessUpdateDiff,
  createDefaultBusinessHours,
  createDefaultCommunityOffer,
  formatDayHoursLabel,
  formatOfferBadgeText,
  formatTime12Hour,
  isOvernightWindow,
  normalizeCouponCode,
  summarizeBusinessHoursCompact,
  validateBusinessHours,
  validateCommunityOffer,
} from "../businessPhase3.ts";

test("formats 12-hour times, overnight windows, closed days, and null hours safely", () => {
  assert.equal(formatTime12Hour("00:00"), "12:00 AM");
  assert.equal(formatTime12Hour("09:30"), "9:30 AM");
  assert.equal(formatTime12Hour("12:00"), "12:00 PM");
  assert.equal(formatTime12Hour("18:00"), "6:00 PM");
  assert.equal(formatTime12Hour("23:30"), "11:30 PM");

  assert.equal(isOvernightWindow("18:00", "02:00"), true);
  assert.equal(isOvernightWindow("09:30", "20:00"), false);

  assert.equal(
    formatDayHoursLabel({ isClosed: true, openTime: null, closeTime: null }),
    "Closed"
  );
  assert.equal(
    formatDayHoursLabel({ isClosed: false, openTime: "09:30", closeTime: "20:00" }),
    "9:30 AM – 8:00 PM"
  );
  assert.equal(
    formatDayHoursLabel({ isClosed: false, openTime: "18:00", closeTime: "02:00" }),
    "6:00 PM – 2:00 AM (Next day)"
  );

  // Missing/null hours return null — never interpreted as Closed
  assert.equal(summarizeBusinessHoursCompact(null), null);
  assert.equal(summarizeBusinessHoursCompact(undefined), null);
});

test("validates 7-day businessHours (overnight allowed, identical open/close rejected, closed clears times)", () => {
  const valid = createDefaultBusinessHours("09:30", "20:00");
  assert.equal(validateBusinessHours(valid), null);
  assert.equal(valid.timezone, "Asia/Kolkata");

  // Overnight allowed
  valid.days.friday = { isClosed: false, openTime: "18:00", closeTime: "02:00" };
  assert.equal(validateBusinessHours(valid), null);

  // Identical open/close rejected
  const same = createDefaultBusinessHours("10:00", "10:00");
  assert.match(validateBusinessHours(same) || "", /identical/i);

  // Invalid format rejected
  const badFmt = createDefaultBusinessHours("09:00", "20:00");
  badFmt.days.monday = { isClosed: false, openTime: "25:00", closeTime: "20:00" };
  assert.match(validateBusinessHours(badFmt) || "", /HH:mm/i);

  // Closed day with times rejected
  const closedWithTimes = createDefaultBusinessHours("09:00", "20:00");
  closedWithTimes.days.sunday = { isClosed: true, openTime: "10:00", closeTime: "14:00" };
  assert.match(validateBusinessHours(closedWithTimes) || "", /closed/i);

  // Null hours are valid (optional)
  assert.equal(validateBusinessHours(null), null);
});

test("validates communityOffer (text-only, percentage, coupon rules, draft preservation)", () => {
  assert.equal(normalizeCouponCode(" abmm_10 "), "ABMM_10");

  // Disabled empty offer valid
  const disabledEmpty = validateCommunityOffer({
    enabled: false,
    title: "",
    description: "",
    discountPercentText: "",
    couponCode: "",
  });
  assert.equal(disabledEmpty.error, null);
  assert.equal(disabledEmpty.parsed.enabled, false);

  // Enabled without title rejected
  const missingTitle = validateCommunityOffer({
    enabled: true,
    title: " ",
    description: "",
    discountPercentText: "10",
    couponCode: "",
  });
  assert.match(missingTitle.error || "", /title/i);

  // Enabled text-only offer (no discountPercent)
  const textOnly = validateCommunityOffer({
    enabled: true,
    title: "Free Consultation",
    description: "Valid on walk-in inquiries",
    discountPercentText: "",
    couponCode: "",
  });
  assert.equal(textOnly.error, null);
  assert.equal(textOnly.parsed.discountPercent, null);
  assert.equal(
    formatOfferBadgeText({ enabled: true, title: "Free Consultation" }),
    "Free Consultation"
  );

  // Enabled percentage + coupon
  const pct = validateCommunityOffer({
    enabled: true,
    title: "Samaj Special",
    description: "",
    discountPercentText: "15",
    couponCode: "abmm-15",
  });
  assert.equal(pct.error, null);
  assert.equal(pct.parsed.discountPercent, 15);
  assert.equal(pct.parsed.couponCode, "ABMM-15");
  assert.equal(
    formatOfferBadgeText({
      enabled: true,
      title: "Samaj Special",
      discountPercent: 15,
      couponCode: "ABMM-15",
    }),
    "15% OFF · Samaj Special"
  );

  // Invalid percent / coupon rejected
  assert.ok(
    validateCommunityOffer({
      enabled: true,
      title: "Valid Offer",
      description: "",
      discountPercentText: "101",
      couponCode: "",
    }).error
  );
  assert.ok(
    validateCommunityOffer({
      enabled: true,
      title: "Valid Offer",
      description: "",
      discountPercentText: "",
      couponCode: "bad code!",
    }).error
  );

  // Disabled draft preserves title/code while formatOfferBadgeText omits disabled offers
  const draft = validateCommunityOffer({
    enabled: false,
    title: "Draft Offer",
    description: "Not live yet",
    discountPercentText: "20",
    couponCode: "DRAFT20",
  });
  assert.equal(draft.error, null);
  assert.equal(draft.parsed.title, "Draft Offer");
  assert.equal(formatOfferBadgeText({ enabled: false, title: "Draft Offer" }), "");
});

test("buildBusinessUpdateDiff omits unchanged major fields during hours/offer minor edits", () => {
  const original = {
    name: "Laddha Silk",
    designation: "Owner",
    category: "Textiles & Garments",
    kshetra: "Annapurna",
    description: "Fine sarees",
    address: "Shop 10",
    mapUrl: "https://maps.google.com/?q=10",
    website: "https://example.com",
    logoUrl: "",
    products: ["Sarees", "Handloom"],
    businessPhone: null,
    whatsappNumber: null,
    visibility: {
      showBusinessPhone: false,
      showWhatsappNumber: false,
      showAddress: true,
    },
    businessHours: createDefaultBusinessHours("09:30", "20:00"),
    communityOffer: createDefaultCommunityOffer(),
  };

  const nextMinorOnly = {
    ...original,
    businessHours: {
      ...original.businessHours,
      days: {
        ...original.businessHours.days,
        friday: { isClosed: false, openTime: "18:00", closeTime: "02:00" },
      },
    },
    communityOffer: {
      enabled: true,
      title: "Free Consultation",
      description: "",
      discountPercent: null,
      couponCode: "",
    },
  };

  const { patch, majorChanged } = buildBusinessUpdateDiff(original, nextMinorOnly);
  assert.equal(majorChanged, false);
  assert.deepEqual(Object.keys(patch).sort(), ["businessHours", "communityOffer"]);
  assert.equal(patch.name, undefined);
  assert.equal(patch.category, undefined);
  assert.equal(patch.address, undefined);
  assert.equal(patch.products, undefined);
  assert.equal(patch.website, undefined);
  assert.equal(patch.mapUrl, undefined);

  // Changing visibility to hide address is a minor edit
  const hideAddr = buildBusinessUpdateDiff(original, {
    ...original,
    visibility: { ...original.visibility, showAddress: false },
  });
  assert.equal(hideAddr.majorChanged, false);
  assert.deepEqual(hideAddr.patch, { visibility: { showAddress: false } });
});

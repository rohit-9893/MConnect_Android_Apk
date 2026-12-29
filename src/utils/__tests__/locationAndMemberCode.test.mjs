import assert from "node:assert/strict";
import test from "node:test";
import {
  applyManualLocationFieldEdit,
  classifyLocationError,
  extractCoarseLocation,
  formatCoarseLocationLabel,
  formatMemberCodeDisplay,
  formatShortLocationBadge,
  isStaleAsyncRequest,
  mapReverseGeocodeToDraft,
  ownerLocationToDraft,
  validateLocationDraft,
} from "../location.ts";
import { buildBusinessUpdateDiff } from "../businessPhase3.ts";
import {
  buildAllowlistedSharePayload,
  formatAllowlistedShareMessage,
  formatAllowlistedVcfContent,
} from "../cardPrivacy.ts";

test("applyManualLocationFieldEdit clears stale GPS coordinates on geo field edit", () => {
  const gpsDraft = {
    country: "India",
    state: "Madhya Pradesh",
    city: "Indore",
    area: "Annapurna",
    postalCode: "452009",
    latitude: 22.6951,
    longitude: 75.8398,
    source: "gps",
  };

  // Editing postalCode alone preserves coords & source
  const postalOnly = applyManualLocationFieldEdit(gpsDraft, "postalCode", "452010");
  assert.equal(postalOnly.latitude, 22.6951);
  assert.equal(postalOnly.longitude, 75.8398);
  assert.equal(postalOnly.source, "gps");

  // Editing city clears stale coords & switches source to manual
  const cityEdited = applyManualLocationFieldEdit(gpsDraft, "city", "Ujjain");
  assert.equal(cityEdited.city, "Ujjain");
  assert.equal(cityEdited.latitude, null);
  assert.equal(cityEdited.longitude, null);
  assert.equal(cityEdited.source, "manual");
});

test("validateLocationDraft enforces required coarse fields and paired finite coords", () => {
  const missingCity = validateLocationDraft({
    country: "India",
    state: "MP",
    city: "",
    area: "",
    postalCode: "",
    latitude: null,
    longitude: null,
    source: "manual",
  });
  assert.ok(missingCity.error);
  assert.equal(missingCity.value, null);

  const partialCoords = validateLocationDraft({
    country: "India",
    state: "MP",
    city: "Indore",
    area: "Annapurna",
    postalCode: "452009",
    latitude: 22.7,
    longitude: null,
    source: "gps",
  });
  assert.ok(partialCoords.error);

  const badPostal = validateLocationDraft({
    country: "India",
    state: "MP",
    city: "Indore",
    area: "",
    postalCode: "!",
    latitude: null,
    longitude: null,
    source: "manual",
  });
  assert.ok(badPostal.error);

  const valid = validateLocationDraft({
    country: "India",
    state: "Madhya Pradesh",
    city: "Indore",
    area: "Annapurna",
    postalCode: "452009",
    latitude: 22.6951234,
    longitude: 75.8398123,
    source: "gps",
  });
  assert.equal(valid.error, null);
  assert.deepEqual(valid.value, {
    country: "India",
    state: "Madhya Pradesh",
    city: "Indore",
    area: "Annapurna",
    postalCode: "452009",
    latitude: 22.695123,
    longitude: 75.839812,
    source: "gps",
  });
});

test("reverse geocode mapping, error messages, and stale request guard work cleanly", () => {
  const complete = mapReverseGeocodeToDraft(
    {
      country: "India",
      region: "Madhya Pradesh",
      city: "Indore",
      district: "Annapurna",
      postalCode: "452009",
    },
    { latitude: 22.69, longitude: 75.83 }
  );
  assert.equal(complete.incomplete, false);
  assert.equal(complete.draft.area, "Annapurna");
  assert.equal(complete.draft.source, "gps");

  const incomplete = mapReverseGeocodeToDraft(
    { country: "India", region: null, city: null },
    { latitude: 22.69, longitude: 75.83 }
  );
  assert.equal(incomplete.incomplete, true);

  assert.match(classifyLocationError("permission_blocked"), /Settings/i);
  assert.match(classifyLocationError("services_disabled"), /GPS/i);
  assert.equal(isStaleAsyncRequest(1, 2), true);
  assert.equal(isStaleAsyncRequest(2, 2), false);

  const roundTripped = ownerLocationToDraft(complete.draft);
  assert.equal(roundTripped.city, "Indore");
});

test("coarse formatting, Member ID display, and strict sharing privacy never leak coordinates or postalCode", () => {
  assert.equal(formatMemberCodeDisplay("MC-2026-000042"), "MC-2026-000042");
  assert.equal(formatMemberCodeDisplay(null), "");
  assert.equal(formatMemberCodeDisplay(""), "");

  const ownerLoc = {
    country: "India",
    state: "Madhya Pradesh",
    city: "Indore",
    area: "Annapurna",
    postalCode: "452009",
    latitude: 22.6951,
    longitude: 75.8398,
    source: "gps",
  };

  assert.deepEqual(extractCoarseLocation(ownerLoc), {
    country: "India",
    state: "Madhya Pradesh",
    city: "Indore",
    area: "Annapurna",
  });
  assert.equal(
    formatCoarseLocationLabel(ownerLoc, "Madhya"),
    "Annapurna, Indore, Madhya Pradesh"
  );
  assert.equal(formatCoarseLocationLabel(null, "Madhya"), "Madhya");
  assert.equal(formatShortLocationBadge(null, ""), "");

  const member = {
    id: "m1",
    name: "Rajat Laddha",
    gotra: "Laddha",
    memberCode: "MC-2026-000007",
    abmmId: "ABMM-OLD-99",
    kshetra: "Annapurna",
    location: extractCoarseLocation(ownerLoc),
    ownerLocation: ownerLoc,
    homeAddress: "42 Private House",
    homeMapUrl: "https://maps.google.com/?q=private",
    visibility: { showMobile: false, showProfilePhoto: true },
  };

  const share = buildAllowlistedSharePayload(member, null);
  assert.equal(share.memberCode, "MC-2026-000007");
  assert.equal(share.locationLabel, "Annapurna, Indore, Madhya Pradesh");
  const vcf = formatAllowlistedVcfContent(member, null);
  const wa = formatAllowlistedShareMessage(member, null);

  for (const secret of ["452009", "22.6951", "75.8398", "42 Private House", "q=private"]) {
    assert.equal(JSON.stringify(share).includes(secret), false);
    assert.equal(vcf.includes(secret), false);
    assert.equal(wa.includes(secret), false);
  }
  assert.match(vcf, /MConnect ID: MC-2026-000007/);
  assert.match(wa, /MConnect ID: MC-2026-000007/);
  assert.match(wa, /ABMM ID \(Legacy\): ABMM-OLD-99/);
});

test("buildBusinessUpdateDiff flags coarse location changes as major and coord-only as minor", () => {
  const original = {
    name: "Laddha Shop",
    category: "Textiles & Garments",
    designation: "",
    description: "",
    address: "Shop 1",
    mapUrl: "",
    website: "",
    logoUrl: "",
    products: ["Sarees"],
    businessPhone: null,
    whatsappNumber: null,
    visibility: { showAddress: true, showBusinessPhone: false, showWhatsappNumber: false },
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
  };

  const coordOnly = buildBusinessUpdateDiff(original, {
    ...original,
    location: {
      ...original.location,
      latitude: 22.696,
      longitude: 75.84,
    },
  });
  assert.equal(coordOnly.majorChanged, false);
  assert.ok(coordOnly.patch.location);

  const areaChanged = buildBusinessUpdateDiff(original, {
    ...original,
    location: {
      ...original.location,
      area: "Vijay Nagar",
      latitude: null,
      longitude: null,
      source: "manual",
    },
  });
  assert.equal(areaChanged.majorChanged, true);
});

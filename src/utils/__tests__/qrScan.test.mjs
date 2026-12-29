import assert from "node:assert/strict";
import test from "node:test";
import {
  ANON_VISITOR_STORAGE_KEY,
  buildAnalyticsSearchParams,
  classifyQrResolveError,
  createAnonVisitorKeyManager,
  executeScanTrackingWithRetry,
  extractQrToken,
  generateSecureUuidV4,
  parseValidCooldownMinutes,
  UUID_V4_REGEX,
  validateAnalyticsCustomRange,
} from "../qrScan.ts";

function createMemoryStorage() {
  const map = new Map();
  return {
    async getItem(key) {
      return map.get(key) ?? null;
    },
    async setItem(key, value) {
      map.set(key, value);
    },
    snapshot() {
      return map;
    },
  };
}

test("extractQrToken resolves exact 32-char token from deep links, API URLs, and raw tokens", () => {
  const token = "AbCdEfGhIjKlMnOpQrStUvWxYz0123_-";
  assert.equal(extractQrToken(token), token);
  assert.equal(extractQrToken(`https://mconnect.local/b/${token}`), token);
  assert.equal(
    extractQrToken(`https://mconnect.local/b/${token}?utm_source=qr#section`),
    token
  );
  assert.equal(
    extractQrToken(`http://localhost:5000/api/v1/businesses/qr/${token}`),
    token
  );
  assert.equal(extractQrToken("https://mconnect.local/b/too_short"), null);
  assert.equal(extractQrToken("BEGIN:VCARD\nFN:Member\nEND:VCARD"), null);
});

test("generateSecureUuidV4 outputs unique valid lowercase RFC 4122 v4 UUIDs", () => {
  const set = new Set();
  for (let i = 0; i < 100; i += 1) {
    const id = generateSecureUuidV4();
    assert.match(id, UUID_V4_REGEX);
    assert.equal(id, id.toLowerCase());
    set.add(id);
  }
  assert.equal(set.size, 100);
});

test("createAnonVisitorKeyManager persists and reuses a single anonVisitorKey", async () => {
  const storage = createMemoryStorage();
  const manager = createAnonVisitorKeyManager(storage);

  const [first, second] = await Promise.all([
    manager.getOrCreate(),
    manager.getOrCreate(),
  ]);
  assert.match(first, UUID_V4_REGEX);
  assert.equal(first, second);
  assert.equal(storage.snapshot().get(ANON_VISITOR_STORAGE_KEY), first);

  const manager2 = createAnonVisitorKeyManager(storage);
  const third = await manager2.getOrCreate();
  assert.equal(third, first);
});

test("classifyQrResolveError distinguishes 404, network, 429, and 5xx states cleanly", () => {
  const notFound = classifyQrResolveError({
    status: 404,
    code: "BUSINESS_NOT_FOUND",
  });
  assert.equal(notFound.kind, "unavailable");
  assert.equal(notFound.canRetry, false);

  const network = classifyQrResolveError({ status: 0, code: "NETWORK_ERROR" });
  assert.equal(network.kind, "network");
  assert.equal(network.canRetry, true);

  const rateLimited = classifyQrResolveError({
    status: 429,
    code: "RATE_LIMIT_EXCEEDED",
  });
  assert.equal(rateLimited.kind, "rate_limited");
  assert.equal(rateLimited.canRetry, true);

  const serverErr = classifyQrResolveError({ status: 503, code: "API_ERROR" });
  assert.equal(serverErr.kind, "server_error");
  assert.equal(serverErr.canRetry, true);
});

test("executeScanTrackingWithRetry handles anonymous counted=true and counted=false with strict payload", async () => {
  const storage = createMemoryStorage();
  const anonMgr = createAnonVisitorKeyManager(storage);
  const captured = [];
  const token = "AbCdEfGhIjKlMnOpQrStUvWxYz0123_-";

  const firstEventId = generateSecureUuidV4();
  const resCounted = await executeScanTrackingWithRetry({
    qrToken: token,
    clientEventId: firstEventId,
    source: "mobile_app",
    getAccessToken: () => null,
    refreshAccessToken: async () => null,
    getAnonVisitorKey: () => anonMgr.getOrCreate(),
    sendScanRequest: async (_qr, payload, accessToken) => {
      captured.push({
        payload: { ...payload },
        token: accessToken ?? null,
      });
      return { accepted: true, counted: true };
    },
  });

  assert.deepEqual(resCounted, { accepted: true, counted: true });
  assert.equal(captured[0].token, null);
  assert.deepEqual(Object.keys(captured[0].payload).sort(), [
    "anonVisitorKey",
    "clientEventId",
    "source",
  ]);
  assert.equal(captured[0].payload.clientEventId, firstEventId);
  assert.equal(captured[0].payload.source, "mobile_app");

  const secondEventId = generateSecureUuidV4();
  const resSuppressed = await executeScanTrackingWithRetry({
    qrToken: token,
    clientEventId: secondEventId,
    source: "mobile_app",
    getAccessToken: () => null,
    refreshAccessToken: async () => null,
    getAnonVisitorKey: () => anonMgr.getOrCreate(),
    sendScanRequest: async () => ({ accepted: true, counted: false }),
  });
  assert.deepEqual(resSuppressed, { accepted: true, counted: false });
});

test("executeScanTrackingWithRetry reuses exact clientEventId on transient retries and omits anonVisitorKey when logged in", async () => {
  const storage = createMemoryStorage();
  const anonMgr = createAnonVisitorKeyManager(storage);
  const eventIds = [];
  let anonRequested = false;
  let attempts = 0;

  const clientEventId = generateSecureUuidV4();
  const result = await executeScanTrackingWithRetry({
    qrToken: "AbCdEfGhIjKlMnOpQrStUvWxYz0123_-",
    clientEventId,
    source: "mobile_app",
    getAccessToken: () => "valid-jwt",
    refreshAccessToken: async () => null,
    getAnonVisitorKey: async () => {
      anonRequested = true;
      return anonMgr.getOrCreate();
    },
    sendScanRequest: async (_qr, payload, accessToken) => {
      attempts += 1;
      eventIds.push(payload.clientEventId);
      assert.equal(accessToken, "valid-jwt");
      assert.equal("anonVisitorKey" in payload, false);
      if (attempts < 3) {
        throw { status: 0, code: "NETWORK_ERROR" };
      }
      return { accepted: true, counted: true };
    },
    sleep: async () => {},
  });

  assert.equal(anonRequested, false);
  assert.equal(attempts, 3);
  assert.deepEqual(eventIds, [clientEventId, clientEventId, clientEventId]);
  assert.deepEqual(result, { accepted: true, counted: true });
});

test("executeScanTrackingWithRetry refreshes once on 401 and NEVER downgrades failed auth to anonymous", async () => {
  const storage = createMemoryStorage();
  const anonMgr = createAnonVisitorKeyManager(storage);
  const clientEventId = generateSecureUuidV4();

  // Case A: 401 followed by successful refresh -> retries as authenticated with same clientEventId
  const callsA = [];
  const refreshedRes = await executeScanTrackingWithRetry({
    qrToken: "AbCdEfGhIjKlMnOpQrStUvWxYz0123_-",
    clientEventId,
    getAccessToken: () => "expired-jwt",
    refreshAccessToken: async () => "fresh-jwt",
    getAnonVisitorKey: () => anonMgr.getOrCreate(),
    sendScanRequest: async (_qr, _payload, accessToken) => {
      callsA.push(accessToken ?? null);
      if (accessToken === "expired-jwt") {
        throw { status: 401, code: "ACCESS_TOKEN_EXPIRED" };
      }
      return { accepted: true, counted: true };
    },
    sleep: async () => {},
  });
  assert.deepEqual(callsA, ["expired-jwt", "fresh-jwt"]);
  assert.deepEqual(refreshedRes, { accepted: true, counted: true });

  // Case B: 401 where refresh fails -> MUST NOT send anonymous fallback
  const callsB = [];
  let authInvalidated = false;
  const failedRefreshRes = await executeScanTrackingWithRetry({
    qrToken: "AbCdEfGhIjKlMnOpQrStUvWxYz0123_-",
    clientEventId,
    getAccessToken: () => "expired-jwt",
    refreshAccessToken: async () => null,
    onAuthInvalid: () => {
      authInvalidated = true;
    },
    getAnonVisitorKey: () => anonMgr.getOrCreate(),
    sendScanRequest: async (_qr, _payload, accessToken) => {
      callsB.push(accessToken ?? null);
      throw { status: 401, code: "INVALID_ACCESS_TOKEN" };
    },
    sleep: async () => {},
  });
  assert.equal(failedRefreshRes, null);
  assert.equal(authInvalidated, true);
  assert.deepEqual(callsB, ["expired-jwt"]);

  // Case C: 403 blocked authenticated account -> abort cleanly, zero anonymous retry
  const callsC = [];
  const blockedRes = await executeScanTrackingWithRetry({
    qrToken: "AbCdEfGhIjKlMnOpQrStUvWxYz0123_-",
    clientEventId,
    getAccessToken: () => "blocked-jwt",
    refreshAccessToken: async () => "fresh-jwt",
    getAnonVisitorKey: () => anonMgr.getOrCreate(),
    sendScanRequest: async (_qr, _payload, accessToken) => {
      callsC.push(accessToken ?? null);
      throw { status: 403, code: "ACCOUNT_BLOCKED" };
    },
    sleep: async () => {},
  });
  assert.equal(blockedRes, null);
  assert.deepEqual(callsC, ["blocked-jwt"]);
});

test("executeScanTrackingWithRetry does not retry non-transient 429 or QR_SCAN_NOT_CONFIGURED", async () => {
  const storage = createMemoryStorage();
  const anonMgr = createAnonVisitorKeyManager(storage);
  let rateCalls = 0;
  const r429 = await executeScanTrackingWithRetry({
    qrToken: "AbCdEfGhIjKlMnOpQrStUvWxYz0123_-",
    clientEventId: generateSecureUuidV4(),
    getAccessToken: () => null,
    refreshAccessToken: async () => null,
    getAnonVisitorKey: () => anonMgr.getOrCreate(),
    sendScanRequest: async () => {
      rateCalls += 1;
      throw { status: 429, code: "RATE_LIMIT_EXCEEDED" };
    },
    sleep: async () => {},
  });
  assert.equal(r429, null);
  assert.equal(rateCalls, 1);

  let cfgCalls = 0;
  const rNotCfg = await executeScanTrackingWithRetry({
    qrToken: "AbCdEfGhIjKlMnOpQrStUvWxYz0123_-",
    clientEventId: generateSecureUuidV4(),
    getAccessToken: () => null,
    refreshAccessToken: async () => null,
    getAnonVisitorKey: () => anonMgr.getOrCreate(),
    sendScanRequest: async () => {
      cfgCalls += 1;
      throw { status: 503, code: "QR_SCAN_NOT_CONFIGURED" };
    },
    sleep: async () => {},
  });
  assert.equal(rNotCfg, null);
  assert.equal(cfgCalls, 1);
});

test("validateAnalyticsCustomRange enforces YYYY-MM-DD, from<=to, <=90d, and no future IST dates", () => {
  assert.equal(validateAnalyticsCustomRange("2026-12-22", "2026-12-28", "2026-12-29"), null);
  assert.equal(validateAnalyticsCustomRange("2026-12-29", "2026-12-29", "2026-12-29"), null);
  assert.notEqual(validateAnalyticsCustomRange("2026-02-30", "2026-03-01", "2026-12-29"), null);
  assert.notEqual(validateAnalyticsCustomRange("2026-12-28", "2026-12-22", "2026-12-29"), null);
  assert.notEqual(validateAnalyticsCustomRange("2026-12-28", "2026-12-30", "2026-12-29"), null);
  assert.notEqual(validateAnalyticsCustomRange("2026-09-01", "2026-12-28", "2026-12-29"), null);
  assert.equal(validateAnalyticsCustomRange("2026-09-30", "2026-12-28", "2026-12-29"), null);
});

test("buildAnalyticsSearchParams keeps preset and custom from/to mutually exclusive", () => {
  assert.equal(buildAnalyticsSearchParams().toString(), "preset=7d");
  assert.equal(buildAnalyticsSearchParams({ preset: "today" }).toString(), "preset=today");
  assert.equal(buildAnalyticsSearchParams({ preset: "30d" }).toString(), "preset=30d");
  assert.equal(
    buildAnalyticsSearchParams({ from: "2026-12-22", to: "2026-12-28" }).toString(),
    "from=2026-12-22&to=2026-12-28"
  );
  assert.throws(() =>
    buildAnalyticsSearchParams({ preset: "7d", from: "2026-12-22", to: "2026-12-28" })
  );
  assert.throws(() => buildAnalyticsSearchParams({ from: "2026-12-22" }));
});

test("parseValidCooldownMinutes accepts only integers in 15..1440", () => {
  assert.equal(parseValidCooldownMinutes(15), 15);
  assert.equal(parseValidCooldownMinutes("60"), 60);
  assert.equal(parseValidCooldownMinutes("1440"), 1440);
  assert.equal(parseValidCooldownMinutes(14), null);
  assert.equal(parseValidCooldownMinutes(1441), null);
  assert.equal(parseValidCooldownMinutes("abc"), null);
  assert.equal(parseValidCooldownMinutes("15.5"), null);
});


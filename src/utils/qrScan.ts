import type {
  AnalyticsRangeParams,
  QrScanSource,
  RecordQrScanPayload,
  RecordQrScanResult,
} from "@/types/mconnect";

export const UUID_V4_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const QR_TOKEN_REGEX = /^[A-Za-z0-9_-]{32}$/;

export const ANON_VISITOR_STORAGE_KEY = "mconnect_qr_anon_visitor_v1";

/**
 * Extracts a 32-char opaque Business QR token from deep-link URLs (`https://domain/b/<token>`),
 * API URLs (`/businesses/qr/<token>`), or raw token input.
 */
export function extractQrToken(rawValue: string): string | null {
  const trimmed = String(rawValue || "").trim();
  if (!trimmed) return null;

  if (QR_TOKEN_REGEX.test(trimmed)) {
    return trimmed;
  }

  const deepLinkMatch = trimmed.match(
    /\/(?:b|businesses\/qr)\/([A-Za-z0-9_-]{32})(?:[/?#]|$)/
  );
  if (deepLinkMatch?.[1]) {
    return deepLinkMatch[1];
  }

  return null;
}

export interface ScannerErrorInfo {
  kind: "unavailable" | "network" | "rate_limited" | "server_error";
  title: string;
  message: string;
  canRetry: boolean;
}

interface HttpLikeError {
  status?: number;
  code?: string;
  message?: string;
}

export interface KeyValueStorage {
  getItem: (key: string) => Promise<string | null>;
  setItem: (key: string, value: string) => Promise<void>;
}

/**
 * Generates a lowercase RFC 4122 UUIDv4 using a cryptographically secure source
 * (injected Expo native UUIDv4 or WebCrypto `randomUUID` / `getRandomValues`).
 */
export function generateSecureUuidV4(preferredGenerator?: () => string): string {
  if (preferredGenerator) {
    const candidate = String(preferredGenerator() || "").trim().toLowerCase();
    if (UUID_V4_REGEX.test(candidate)) {
      return candidate;
    }
  }

  const expoNativeUuidv4 = (
    globalThis as { expo?: { uuidv4?: () => string } }
  ).expo?.uuidv4;
  if (typeof expoNativeUuidv4 === "function") {
    const candidate = String(expoNativeUuidv4() || "").trim().toLowerCase();
    if (UUID_V4_REGEX.test(candidate)) {
      return candidate;
    }
  }

  const webCrypto = globalThis.crypto as
    | {
        randomUUID?: () => string;
        getRandomValues?: (array: Uint8Array) => Uint8Array;
      }
    | undefined;

  if (typeof webCrypto?.randomUUID === "function") {
    return webCrypto.randomUUID().toLowerCase();
  }

  if (typeof webCrypto?.getRandomValues === "function") {
    const bytes = new Uint8Array(16);
    webCrypto.getRandomValues(bytes);
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0"));
    return [
      hex.slice(0, 4).join(""),
      hex.slice(4, 6).join(""),
      hex.slice(6, 8).join(""),
      hex.slice(8, 10).join(""),
      hex.slice(10, 16).join(""),
    ].join("-");
  }

  throw new Error("Secure UUIDv4 generator is unavailable on this runtime.");
}

/**
 * Manages a single persisted random UUIDv4 key for anonymous QR scan visits.
 */
export function createAnonVisitorKeyManager(
  storage: KeyValueStorage,
  uuidGenerator: () => string = () => generateSecureUuidV4()
) {
  let cachedKey: string | null = null;
  let inFlightPromise: Promise<string> | null = null;

  return {
    async getOrCreate(): Promise<string> {
      if (cachedKey && UUID_V4_REGEX.test(cachedKey)) {
        return cachedKey;
      }
      if (inFlightPromise) {
        return inFlightPromise;
      }

      inFlightPromise = (async () => {
        try {
          const stored = await storage.getItem(ANON_VISITOR_STORAGE_KEY);
          const cleanStored = stored ? stored.trim().toLowerCase() : "";
          if (UUID_V4_REGEX.test(cleanStored)) {
            cachedKey = cleanStored;
            return cleanStored;
          }
        } catch {
          // Proceed cleanly to generate a fresh UUIDv4 if storage read fails
        }

        const freshKey = uuidGenerator().toLowerCase();
        cachedKey = freshKey;
        try {
          await storage.setItem(ANON_VISITOR_STORAGE_KEY, freshKey);
        } catch {
          // Non-fatal; keep key cached for current session lifetime
        }
        return freshKey;
      })();

      try {
        return await inFlightPromise;
      } finally {
        inFlightPromise = null;
      }
    },

    resetMemoryCache() {
      cachedKey = null;
    },
  };
}

/**
 * Maps public QR resolution HTTP/network errors into user-safe scanner states.
 */
export function classifyQrResolveError(err: unknown): ScannerErrorInfo {
  const apiErr = (err && typeof err === "object" ? err : {}) as HttpLikeError;
  const status = typeof apiErr.status === "number" ? apiErr.status : -1;
  const code = typeof apiErr.code === "string" ? apiErr.code : "";

  if (status === 404 || code === "BUSINESS_NOT_FOUND") {
    return {
      kind: "unavailable",
      title: "Business QR Unavailable",
      message:
        "Business unavailable. Yeh QR revoked, expired ya abhi pending approval ho sakta hai.",
      canRetry: false,
    };
  }

  if (status === 0 || code === "NETWORK_ERROR") {
    return {
      kind: "network",
      title: "Connection Error",
      message:
        "Backend server se connection nahi ho paaya. Network/Hotspot check karke Retry karein.",
      canRetry: true,
    };
  }

  if (status === 429 || code === "RATE_LIMIT_EXCEEDED") {
    return {
      kind: "rate_limited",
      title: "Too Many Requests",
      message:
        "Bahut zyada QR scan requests ho gayi hain. Thodi der baad Retry karein.",
      canRetry: true,
    };
  }

  if (status >= 500) {
    return {
      kind: "server_error",
      title: "Temporary Server Error",
      message:
        "Server par temporary problem aa rahi hai. Please thodi der baad Retry karein.",
      canRetry: true,
    };
  }

  return {
    kind: "unavailable",
    title: "QR Resolve Failed",
    message:
      typeof apiErr.message === "string" && apiErr.message.trim()
        ? apiErr.message
        : "Yeh QR code resolve nahi ho paaya.",
    canRetry: false,
  };
}

function isTransientScanTrackingError(err: unknown): boolean {
  const apiErr = (err && typeof err === "object" ? err : {}) as HttpLikeError;
  const status = typeof apiErr.status === "number" ? apiErr.status : -1;
  const code = typeof apiErr.code === "string" ? apiErr.code : "";

  if (code === "QR_SCAN_NOT_CONFIGURED") return false;
  if (status === 0 || code === "NETWORK_ERROR") return true;
  if (status === 408 || status === 409) return true;
  return status >= 500;
}

export interface ExecuteScanTrackingOptions {
  qrToken: string;
  clientEventId: string;
  source?: QrScanSource;
  getAccessToken: () => string | null;
  refreshAccessToken: () => Promise<string | null>;
  onAuthInvalid?: () => Promise<void> | void;
  getAnonVisitorKey: () => Promise<string>;
  sendScanRequest: (
    qrToken: string,
    payload: RecordQrScanPayload,
    accessToken?: string | null
  ) => Promise<RecordQrScanResult>;
  maxTransientRetries?: number;
  sleep?: (ms: number) => Promise<void>;
}

/**
 * Records a qualified QR visit non-blockingly using strict auth and retry invariants:
 * - Reuses the exact same `clientEventId` across all retries.
 * - Authenticated visitors send Bearer JWT (without `anonVisitorKey`) and refresh once on 401;
 *   invalid/expired sessions never silently fall back to anonymous requests.
 * - Bounded transient retries only on network/408/409/5xx (excluding `QR_SCAN_NOT_CONFIGURED`).
 */
export async function executeScanTrackingWithRetry({
  qrToken,
  clientEventId,
  source = "mobile_app",
  getAccessToken,
  refreshAccessToken,
  onAuthInvalid,
  getAnonVisitorKey,
  sendScanRequest,
  maxTransientRetries = 2,
  sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
}: ExecuteScanTrackingOptions): Promise<RecordQrScanResult | null> {
  if (!UUID_V4_REGEX.test(clientEventId)) {
    return null;
  }

  const initialToken = getAccessToken();
  const isAuthenticatedMode = Boolean(initialToken);
  let activeToken = initialToken;
  let hasAttemptedRefresh = false;

  const basePayload: RecordQrScanPayload = {
    clientEventId: clientEventId.toLowerCase(),
    source,
  };

  if (!isAuthenticatedMode) {
    basePayload.anonVisitorKey = await getAnonVisitorKey();
  }

  let transientRetriesUsed = 0;

  while (true) {
    try {
      const result = await sendScanRequest(
        qrToken,
        basePayload,
        isAuthenticatedMode ? activeToken : null
      );
      return {
        accepted: Boolean(result?.accepted),
        counted: Boolean(result?.counted),
      };
    } catch (err) {
      const apiErr = (err && typeof err === "object" ? err : {}) as HttpLikeError;
      const status = typeof apiErr.status === "number" ? apiErr.status : -1;

      if (isAuthenticatedMode && status === 401) {
        if (!hasAttemptedRefresh) {
          hasAttemptedRefresh = true;
          try {
            const refreshed = await refreshAccessToken();
            if (refreshed) {
              activeToken = refreshed;
              continue;
            }
          } catch {
            // Fall through to auth invalidation — never downgrade to anonymous
          }
        }
        await onAuthInvalid?.();
        return null;
      }

      if (isAuthenticatedMode && status === 403) {
        // Blocked authenticated session: never downgrade to anonymous
        return null;
      }

      if (
        transientRetriesUsed < maxTransientRetries &&
        isTransientScanTrackingError(err)
      ) {
        transientRetriesUsed += 1;
        await sleep(500 * transientRetriesUsed);
        continue;
      }

      return null;
    }
  }
}

const CALENDAR_DATE_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;

export function getCurrentIstDateString(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

function parseCalendarDate(dateStr: string): { year: number; month: number; day: number } | null {
  const m = CALENDAR_DATE_REGEX.exec(dateStr.trim());
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  const utc = new Date(Date.UTC(year, month - 1, day));
  if (
    utc.getUTCFullYear() !== year ||
    utc.getUTCMonth() !== month - 1 ||
    utc.getUTCDate() !== day
  ) {
    return null;
  }
  return { year, month, day };
}

/**
 * Validates custom IST calendar date filters (`YYYY-MM-DD`, max 90 inclusive days, no future dates).
 * Returns a human-readable error message when invalid, or `null` when valid.
 */
export function validateAnalyticsCustomRange(
  from: string,
  to: string,
  todayIstYmd: string = getCurrentIstDateString()
): string | null {
  const cleanFrom = String(from || "").trim();
  const cleanTo = String(to || "").trim();
  const parsedFrom = parseCalendarDate(cleanFrom);
  const parsedTo = parseCalendarDate(cleanTo);

  if (!parsedFrom || !parsedTo) {
    return "Dates YYYY-MM-DD format mein enter karein (e.g. 2026-12-22).";
  }
  if (cleanFrom > cleanTo) {
    return "'From' date 'To' date se pehle ya barabar honi chahiye.";
  }
  if (cleanFrom > todayIstYmd || cleanTo > todayIstYmd) {
    return "Future dates allowed nahi hain.";
  }

  const msA = Date.UTC(parsedFrom.year, parsedFrom.month - 1, parsedFrom.day);
  const msB = Date.UTC(parsedTo.year, parsedTo.month - 1, parsedTo.day);
  const inclusiveDays = Math.round((msB - msA) / 86_400_000) + 1;
  if (inclusiveDays > 90) {
    return "Custom date range maximum 90 days tak ho sakti hai.";
  }
  return null;
}

/**
 * Builds analytics/scans query parameters enforcing mutual exclusion of `preset` and `from`/`to`.
 */
export function buildAnalyticsSearchParams(
  params?: AnalyticsRangeParams
): URLSearchParams {
  const query = new URLSearchParams();
  const hasFrom = Boolean(params?.from?.trim());
  const hasTo = Boolean(params?.to?.trim());
  const hasPreset = params?.preset !== undefined;

  if (hasPreset && (hasFrom || hasTo)) {
    throw new Error("Cannot combine 'preset' with custom 'from'/'to' dates.");
  }

  if (hasFrom || hasTo) {
    if (!hasFrom || !hasTo) {
      throw new Error("Both 'from' and 'to' dates are required.");
    }
    query.set("from", params!.from!.trim());
    query.set("to", params!.to!.trim());
    return query;
  }

  query.set("preset", params?.preset || "7d");
  return query;
}

export function parseValidCooldownMinutes(raw: number | string): number | null {
  const cleaned = String(raw).trim();
  if (!/^\d+$/.test(cleaned)) return null;
  const num = Number(cleaned);
  if (!Number.isInteger(num) || num < 15 || num > 1440) {
    return null;
  }
  return num;
}

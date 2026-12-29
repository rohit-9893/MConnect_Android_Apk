import Constants from "expo-constants";
import { Platform } from "react-native";
import type {
  AnalyticsRangeParams,
  AuthUser,
  BusinessHours,
  BusinessNotificationPreferences,
  BusinessPayload,
  BusinessQrAnalytics,
  BusinessQrScansPage,
  BusinessQrStatus,
  CardThemeId,
  CoarseLocation,
  CommunityOffer,
  Member,
  MemberProfilePayload,
  OwnerLocation,
  PublicCommunityOffer,
  PublicLinkedBusinessSummary,
  QrScanSource,
  RecordQrScanPayload,
  RecordQrScanResult,
  Shop,
  UpdateBusinessNotificationPayload,
} from "@/types/mconnect";

import {
  buildAnalyticsSearchParams,
  extractQrToken,
  QR_TOKEN_REGEX,
} from "@/utils/qrScan";

export { extractQrToken };

/**
 * Resolves the active Express backend base URL (`/api/v1`).
 * Explicit `EXPO_PUBLIC_API_URL` takes precedence; in local dev, infers laptop LAN/Hotspot IP from Metro `hostUri`.
 */
export function resolveApiBaseUrl(): string {
  const configured = process.env.EXPO_PUBLIC_API_URL?.trim();
  if (configured) {
    return configured.replace(/\/+$/, "");
  }

  const hostUri =
    Constants.expoConfig?.hostUri ||
    Constants.expoGoConfig?.debuggerHost ||
    "";
  const host = hostUri.split(":")[0]?.trim();
  const isTunnelHost =
    !host ||
    host.includes("exp.direct") ||
    host.includes("expo.dev") ||
    host.includes("ngrok");

  if (!isTunnelHost) {
    return `http://${host}:5000/api/v1`;
  }

  if (Platform.OS === "android") {
    return "http://10.0.2.2:5000/api/v1";
  }

  return "http://localhost:5000/api/v1";
}

export class ApiError extends Error {
  status: number;
  code: string;
  details?: Array<{ field?: string; message?: string }>;

  constructor(
    message: string,
    status = 500,
    code = "API_ERROR",
    details?: Array<{ field?: string; message?: string }>
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

interface RawCommunityOffer {
  enabled?: boolean;
  title?: string;
  description?: string;
  discountPercent?: number | null;
  couponCode?: string;
}

interface RawPublicLinkedBusiness {
  id?: string;
  _id?: string;
  name?: string;
  designation?: string;
  category?: string;
  kshetra?: string | null;
  location?: CoarseLocation | null;
  logoUrl?: string;
  website?: string;
  mapUrl?: string;
  isPrimary?: boolean;
  businessHours?: BusinessHours | null;
  communityOffer?: RawCommunityOffer | null;
}

interface RawLocation {
  country?: string;
  state?: string;
  city?: string;
  area?: string;
  postalCode?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  source?: "gps" | "manual";
}

interface RawBackendMember {
  id?: string;
  _id?: string;
  memberCode?: string | null;
  fullName?: string;
  name?: string;
  gotra?: string;
  mobile?: string | null;
  email?: string | null;
  kshetra?: string | null;
  location?: RawLocation | null;
  abmmId?: string | null;
  homeAddress?: string;
  homeMapUrl?: string;
  profilePhoto?: string;
  cardTheme?: CardThemeId;
  business?: {
    name?: string;
    designation?: string;
    category?: string;
    address?: string;
    mapUrl?: string;
    website?: string;
    products?: string[];
  } | null;
  businesses?: RawPublicLinkedBusiness[];
  visibility?: {
    showMobile?: boolean;
    showHomeAddress?: boolean;
    showBusinessInfo?: boolean;
    showProfilePhoto?: boolean;
  };
  approvalStatus?: "pending" | "approved" | "rejected";
  rejectionReason?: string;
  isMobileVerified?: boolean;
  createdAt?: string | null;
  updatedAt?: string | null;
}

interface RawBackendBusiness {
  id?: string;
  _id?: string;
  name?: string;
  designation?: string;
  category?: string;
  kshetra?: string | null;
  location?: RawLocation | null;
  description?: string;
  address?: string;
  mapUrl?: string;
  website?: string;
  logoUrl?: string;
  products?: string[];
  businessPhone?: string | null;
  whatsappNumber?: string | null;
  isPrimary?: boolean;
  isActive?: boolean;
  approvalStatus?: "pending" | "approved" | "rejected";
  rejectionReason?: string;
  visibility?: {
    showBusinessPhone?: boolean;
    showWhatsappNumber?: boolean;
    showAddress?: boolean;
  };
  businessHours?: BusinessHours | null;
  communityOffer?: RawCommunityOffer | null;
  owner?: {
    fullName?: string;
    gotra?: string;
    kshetra?: string | null;
    location?: RawLocation | null;
    profilePhoto?: string;
  } | null;
  createdAt?: string | null;
  updatedAt?: string | null;
}

function mapPublicCommunityOffer(
  raw?: RawCommunityOffer | null
): PublicCommunityOffer | undefined {
  if (!raw || raw.enabled !== true || typeof raw.title !== "string") {
    return undefined;
  }
  const offer: PublicCommunityOffer = {
    enabled: true,
    title: raw.title,
  };
  if (typeof raw.description === "string" && raw.description.length > 0) {
    offer.description = raw.description;
  }
  if (typeof raw.discountPercent === "number" && Number.isInteger(raw.discountPercent)) {
    offer.discountPercent = raw.discountPercent;
  }
  if (typeof raw.couponCode === "string" && raw.couponCode.length > 0) {
    offer.couponCode = raw.couponCode;
  }
  return offer;
}

function mapOwnerCommunityOffer(
  raw?: RawCommunityOffer | null
): CommunityOffer | null {
  if (!raw) return null;
  return {
    enabled: Boolean(raw.enabled),
    title: typeof raw.title === "string" ? raw.title : "",
    description: typeof raw.description === "string" ? raw.description : "",
    discountPercent:
      typeof raw.discountPercent === "number" ? raw.discountPercent : null,
    couponCode: typeof raw.couponCode === "string" ? raw.couponCode : "",
  };
}

function mapCoarseLocation(raw?: RawLocation | null): CoarseLocation | null {
  if (!raw || typeof raw !== "object") return null;
  const country = typeof raw.country === "string" ? raw.country.trim() : "";
  const state = typeof raw.state === "string" ? raw.state.trim() : "";
  const city = typeof raw.city === "string" ? raw.city.trim() : "";
  const area = typeof raw.area === "string" ? raw.area.trim() : "";
  if (!country && !state && !city && !area) return null;
  return { country, state, city, area };
}

function mapOwnerLocation(raw?: RawLocation | null): OwnerLocation | null {
  if (!raw || typeof raw !== "object") return null;
  const coarse = mapCoarseLocation(raw);
  const hasPrivate =
    (raw.postalCode !== undefined && raw.postalCode !== null && raw.postalCode !== "") ||
    typeof raw.latitude === "number" ||
    typeof raw.longitude === "number";
  if (!coarse && !hasPrivate) return null;
  return {
    country: coarse?.country || "",
    state: coarse?.state || "",
    city: coarse?.city || "",
    area: coarse?.area || "",
    postalCode:
      typeof raw.postalCode === "string" && raw.postalCode.trim()
        ? raw.postalCode.trim().toUpperCase()
        : null,
    latitude: typeof raw.latitude === "number" ? raw.latitude : null,
    longitude: typeof raw.longitude === "number" ? raw.longitude : null,
    source: raw.source === "gps" ? "gps" : "manual",
  };
}

function mapPublicLinkedBusiness(
  raw: RawPublicLinkedBusiness
): PublicLinkedBusinessSummary {
  const publicOffer = mapPublicCommunityOffer(raw.communityOffer);
  return {
    id: String(raw.id || raw._id || ""),
    name: raw.name || "",
    designation: raw.designation || "",
    category: raw.category || "",
    kshetra: raw.kshetra || "",
    location: mapCoarseLocation(raw.location),
    logoUrl: raw.logoUrl || "",
    website: raw.website || "",
    ...(raw.mapUrl !== undefined ? { mapUrl: raw.mapUrl } : {}),
    isPrimary: Boolean(raw.isPrimary),
    businessHours: raw.businessHours ?? null,
    ...(publicOffer ? { communityOffer: publicOffer } : {}),
  };
}

export function mapBackendMember(
  raw: RawBackendMember,
  fallbackEmail = "",
  { isOwner = false }: { isOwner?: boolean } = {}
): Member {
  return {
    id: String(raw.id || raw._id || ""),
    memberCode: raw.memberCode || null,
    name: raw.fullName || raw.name || "Community Member",
    gotra: raw.gotra || "",
    mobile: raw.mobile || "",
    email: raw.email || fallbackEmail || "",
    kshetra: raw.kshetra || "",
    location: mapCoarseLocation(raw.location),
    ...(isOwner ? { ownerLocation: mapOwnerLocation(raw.location) } : {}),
    abmmId: raw.abmmId || "",
    homeAddress: raw.homeAddress || "",
    homeMapUrl: raw.homeMapUrl || "",
    profilePhoto: raw.profilePhoto || "",
    businessName: raw.business?.name || "",
    designation: raw.business?.designation || "",
    category: raw.business?.category || "",
    businessAddress: raw.business?.address || "",
    businessMapUrl: raw.business?.mapUrl || "",
    website: raw.business?.website || "",
    products: Array.isArray(raw.business?.products) ? raw.business.products : [],
    cardTheme: raw.cardTheme || "royal-gold-navy",
    verified: raw.approvalStatus ? raw.approvalStatus === "approved" : true,
    isMobileVerified: raw.isMobileVerified,
    approvalStatus: raw.approvalStatus,
    rejectionReason: raw.rejectionReason || "",
    visibility: raw.visibility
      ? {
          showMobile: Boolean(raw.visibility.showMobile),
          showHomeAddress: Boolean(raw.visibility.showHomeAddress),
          showBusinessInfo: raw.visibility.showBusinessInfo ?? true,
          showProfilePhoto: raw.visibility.showProfilePhoto ?? true,
        }
      : undefined,
    linkedBusinesses: Array.isArray(raw.businesses)
      ? raw.businesses.map(mapPublicLinkedBusiness)
      : undefined,
    createdAt: raw.createdAt || null,
    updatedAt: raw.updatedAt || null,
  };
}

export function mapBackendBusiness(raw: RawBackendBusiness): Shop {
  const phone = raw.businessPhone || raw.whatsappNumber || "";
  const isOwnerShape = Boolean(raw.approvalStatus || raw.visibility);
  return {
    id: String(raw.id || raw._id || ""),
    name: raw.name || "",
    designation: raw.designation || "",
    category: raw.category || "",
    kshetra: raw.kshetra || "",
    location: mapCoarseLocation(raw.location),
    ...(isOwnerShape ? { ownerLocation: mapOwnerLocation(raw.location) } : {}),
    description: raw.description || "",
    address: raw.address || "",
    mapUrl: raw.mapUrl || "",
    website: raw.website || "",
    logoUrl: raw.logoUrl || "",
    products: Array.isArray(raw.products) ? raw.products : [],
    mobile: phone,
    whatsappNumber: raw.whatsappNumber || raw.businessPhone || "",
    ownerName: raw.owner?.fullName || "",
    ownerGotra: raw.owner?.gotra || "",
    ownerKshetra: raw.owner?.kshetra || "",
    ownerLocationCoarse: mapCoarseLocation(raw.owner?.location),
    ownerProfilePhoto: raw.owner?.profilePhoto || "",
    isPrimary: Boolean(raw.isPrimary),
    isActive: raw.isActive ?? true,
    approvalStatus: raw.approvalStatus,
    rejectionReason: raw.rejectionReason || "",
    visibility: raw.visibility
      ? {
          showBusinessPhone: Boolean(raw.visibility.showBusinessPhone),
          showWhatsappNumber: Boolean(raw.visibility.showWhatsappNumber),
          showAddress: raw.visibility.showAddress ?? true,
        }
      : undefined,
    businessHours: raw.businessHours ?? null,
    communityOffer: isOwnerShape ? mapOwnerCommunityOffer(raw.communityOffer) : null,
    publicCommunityOffer: mapPublicCommunityOffer(raw.communityOffer) ?? null,
    createdAt: raw.createdAt || null,
    updatedAt: raw.updatedAt || null,
  };
}

interface RequestOptions {
  method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  body?: unknown;
  token?: string | null;
  includeCredentials?: boolean;
}

async function rawRequest<T>(
  path: string,
  options: RequestOptions = {}
): Promise<T> {
  const baseUrl = resolveApiBaseUrl();
  const url = `${baseUrl}${path.startsWith("/") ? path : `/${path}`}`;

  const headers: Record<string, string> = {
    Accept: "application/json",
  };
  if (options.body !== undefined) {
    headers["Content-Type"] = "application/json";
  }
  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }

  let response: Response;
  try {
    response = await fetch(url, {
      method: options.method || "GET",
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      credentials: options.includeCredentials ? "include" : "omit",
    });
  } catch {
    throw new ApiError(
      `Backend server (${baseUrl}) se connection nahi ho paaya. Network/Hotspot ya server running check karein.`,
      0,
      "NETWORK_ERROR"
    );
  }

  let payload: {
    success?: boolean;
    message?: string;
    code?: string;
    details?: Array<{ field?: string; message?: string }>;
    data?: T;
  } | null = null;

  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok || payload?.success === false) {
    const firstDetail = payload?.details?.[0]?.message;
    const message =
      firstDetail ||
      payload?.message ||
      `Request failed (${response.status})`;
    throw new ApiError(
      message,
      response.status,
      payload?.code || "REQUEST_FAILED",
      payload?.details
    );
  }

  return (payload?.data ?? payload) as T;
}

export const authApi = {
  sendOtp: (email: string, purpose: "login" | "registration") =>
    rawRequest<{
      purpose: "login" | "registration";
      expiresInSeconds: number;
      resendCooldownSeconds: number;
    }>("/auth/send-otp", {
      method: "POST",
      body: { email, purpose },
      includeCredentials: true,
    }),

  verifyOtp: (input: {
    email: string;
    code: string;
    purpose: "login" | "registration";
    mobile?: string;
  }) =>
    rawRequest<{
      accessToken: string;
      expiresIn: string;
      expiresInSeconds: number;
      isNewUser: boolean;
      user: AuthUser;
    }>("/auth/verify-otp", {
      method: "POST",
      body: input.mobile ? input : { email: input.email, code: input.code, purpose: input.purpose },
      includeCredentials: true,
    }),

  refresh: () =>
    rawRequest<{
      accessToken: string;
      expiresIn: string;
      expiresInSeconds: number;
      user: AuthUser;
    }>("/auth/refresh", {
      method: "POST",
      includeCredentials: true,
    }),

  me: (token: string) =>
    rawRequest<{ user: AuthUser }>("/auth/me", {
      token,
      includeCredentials: true,
    }),

  logout: () =>
    rawRequest<Record<string, never>>("/auth/logout", {
      method: "POST",
      includeCredentials: true,
    }),
};

export const membersApi = {
  listPublic: async (params?: {
    search?: string;
    kshetra?: string;
    city?: string;
    state?: string;
    area?: string;
    businessCategory?: string;
    page?: number;
    limit?: number;
  }) => {
    const query = new URLSearchParams();
    if (params?.search?.trim()) query.set("search", params.search.trim());
    if (params?.kshetra && params.kshetra !== "All Kshetra") {
      query.set("kshetra", params.kshetra);
    }
    if (params?.city?.trim()) query.set("city", params.city.trim());
    if (params?.state?.trim()) query.set("state", params.state.trim());
    if (params?.area?.trim()) query.set("area", params.area.trim());
    if (params?.businessCategory && params.businessCategory !== "All Categories") {
      query.set("businessCategory", params.businessCategory);
    }
    query.set("page", String(params?.page ?? 1));
    query.set("limit", String(params?.limit ?? 50));

    const data = await rawRequest<{
      members: RawBackendMember[];
      pagination: { page: number; limit: number; total: number; totalPages: number };
    }>(`/members?${query.toString()}`);

    return {
      members: (data.members || []).map((m) => mapBackendMember(m)),
      pagination: data.pagination,
    };
  },

  getPublicById: async (id: string) => {
    const data = await rawRequest<{ member: RawBackendMember }>(`/members/${id}`);
    return mapBackendMember(data.member);
  },

  getMe: async (token: string, userEmail = "") => {
    const data = await rawRequest<{ profile: RawBackendMember }>("/members/me", {
      token,
    });
    return mapBackendMember(data.profile, userEmail, { isOwner: true });
  },

  createProfile: async (
    token: string,
    body: MemberProfilePayload,
    userEmail = ""
  ) => {
    const data = await rawRequest<{ profile: RawBackendMember }>("/members/profile", {
      method: "POST",
      token,
      body,
    });
    return mapBackendMember(data.profile, userEmail, { isOwner: true });
  },

  updateProfile: async (
    token: string,
    body: Partial<MemberProfilePayload>,
    userEmail = ""
  ) => {
    const data = await rawRequest<{ profile: RawBackendMember }>("/members/profile", {
      method: "PATCH",
      token,
      body,
    });
    return mapBackendMember(data.profile, userEmail, { isOwner: true });
  },

  resubmitProfile: async (token: string, userEmail = "") => {
    const data = await rawRequest<{ profile: RawBackendMember }>(
      "/members/profile/resubmit",
      { method: "POST", token }
    );
    return mapBackendMember(data.profile, userEmail, { isOwner: true });
  },
};

export const businessesApi = {
  listPublic: async (params?: {
    search?: string;
    category?: string;
    kshetra?: string;
    city?: string;
    state?: string;
    area?: string;
    page?: number;
    limit?: number;
  }) => {
    const query = new URLSearchParams();
    if (params?.search?.trim()) query.set("search", params.search.trim());
    if (params?.category && params.category !== "All Categories") {
      query.set("category", params.category);
    }
    if (params?.kshetra && params.kshetra !== "All Kshetra") {
      query.set("kshetra", params.kshetra);
    }
    if (params?.city?.trim()) query.set("city", params.city.trim());
    if (params?.state?.trim()) query.set("state", params.state.trim());
    if (params?.area?.trim()) query.set("area", params.area.trim());
    query.set("page", String(params?.page ?? 1));
    query.set("limit", String(params?.limit ?? 50));

    const data = await rawRequest<{
      businesses: RawBackendBusiness[];
      pagination: { page: number; limit: number; total: number; totalPages: number };
    }>(`/businesses?${query.toString()}`);

    return {
      businesses: (data.businesses || []).map(mapBackendBusiness),
      pagination: data.pagination,
    };
  },

  getPublicById: async (id: string) => {
    const data = await rawRequest<{ business: RawBackendBusiness }>(
      `/businesses/${id}`
    );
    return mapBackendBusiness(data.business);
  },

  listMine: async (token: string) => {
    const data = await rawRequest<{ businesses: RawBackendBusiness[] }>(
      "/businesses/mine?limit=50",
      { token }
    );
    return (data.businesses || []).map(mapBackendBusiness);
  },

  create: async (token: string, body: BusinessPayload) => {
    const data = await rawRequest<{ business: RawBackendBusiness }>("/businesses", {
      method: "POST",
      token,
      body,
    });
    return mapBackendBusiness(data.business);
  },

  updateMine: async (token: string, id: string, body: Partial<BusinessPayload>) => {
    const data = await rawRequest<{
      business: RawBackendBusiness;
      resetToPending?: boolean;
    }>(`/businesses/mine/${id}`, {
      method: "PATCH",
      token,
      body,
    });
    return mapBackendBusiness(data.business);
  },

  resubmitMine: async (token: string, id: string) => {
    const data = await rawRequest<{ business: RawBackendBusiness }>(
      `/businesses/mine/${id}/resubmit`,
      { method: "POST", token }
    );
    return mapBackendBusiness(data.business);
  },

  archiveMine: async (token: string, id: string) => {
    await rawRequest(`/businesses/mine/${id}`, {
      method: "DELETE",
      token,
    });
  },

  getMyQr: (token: string, id: string) =>
    rawRequest<BusinessQrStatus>(`/businesses/mine/${id}/qr`, { token }),

  generateMyQr: (token: string, id: string) =>
    rawRequest<BusinessQrStatus>(`/businesses/mine/${id}/qr`, {
      method: "POST",
      token,
      body: {},
    }),

  regenerateMyQr: (token: string, id: string) =>
    rawRequest<BusinessQrStatus>(`/businesses/mine/${id}/qr/regenerate`, {
      method: "POST",
      token,
      body: {},
    }),

  resolveByQrToken: async (qrToken: string) => {
    const data = await rawRequest<{ business: RawBackendBusiness }>(
      `/businesses/qr/${qrToken}`
    );
    return mapBackendBusiness(data.business);
  },

  recordQrScan: (
    qrToken: string,
    payload: RecordQrScanPayload,
    token?: string | null
  ) =>
    rawRequest<RecordQrScanResult>(`/businesses/qr/${qrToken}/scan`, {
      method: "POST",
      body: payload,
      token: token ?? undefined,
    }),

  getMyAnalytics: (
    token: string,
    id: string,
    params?: AnalyticsRangeParams
  ) => {
    const query = buildAnalyticsSearchParams(params);
    return rawRequest<BusinessQrAnalytics>(
      `/businesses/mine/${id}/analytics?${query.toString()}`,
      { token }
    );
  },

  listMyScans: (
    token: string,
    id: string,
    params?: AnalyticsRangeParams & {
      source?: QrScanSource;
      page?: number;
      limit?: number;
    }
  ) => {
    const query = buildAnalyticsSearchParams({
      preset: params?.preset,
      from: params?.from,
      to: params?.to,
    });
    if (params?.source) query.set("source", params.source);
    if (params?.page) query.set("page", String(params.page));
    if (params?.limit) query.set("limit", String(params.limit));
    return rawRequest<BusinessQrScansPage>(
      `/businesses/mine/${id}/scans?${query.toString()}`,
      { token }
    );
  },

  getMyNotifications: (token: string, id: string) =>
    rawRequest<BusinessNotificationPreferences>(
      `/businesses/mine/${id}/notifications`,
      { token }
    ),

  updateMyNotifications: (
    token: string,
    id: string,
    payload: UpdateBusinessNotificationPayload
  ) =>
    rawRequest<BusinessNotificationPreferences>(
      `/businesses/mine/${id}/notifications`,
      {
        method: "PATCH",
        token,
        body: payload,
      }
    ),
};

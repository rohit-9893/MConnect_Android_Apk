export type BackendUserRole =
  | "community_member"
  | "business_owner"
  | "directory_admin";

export type ApprovalStatus = "pending" | "approved" | "rejected";

export type CardThemeId =
  | "royal-gold-navy"
  | "heritage-maroon"
  | "emerald-green"
  | "onyx-titanium";

export interface CardThemeConfig {
  id: CardThemeId;
  name: string;
  bgPrimary: string;
  bgSecondary: string;
  borderColor: string;
  accentColor: string;
  tagBg: string;
  tagText: string;
}

export interface AuthUser {
  id: string;
  email: string;
  emailVerifiedAt: string | null;
  mobile: string | null;
  mobileVerifiedAt: string | null;
  role: BackendUserRole;
  status: "active" | "blocked";
  lastLoginAt?: string | null;
}

export interface MemberVisibility {
  showMobile: boolean;
  showHomeAddress: boolean;
  showBusinessInfo: boolean;
  showProfilePhoto: boolean;
}

export interface BusinessVisibility {
  showBusinessPhone: boolean;
  showWhatsappNumber: boolean;
  showAddress: boolean;
}

export type BusinessDayKey =
  | "monday"
  | "tuesday"
  | "wednesday"
  | "thursday"
  | "friday"
  | "saturday"
  | "sunday";

export interface BusinessDayHours {
  isClosed: boolean;
  openTime: string | null;
  closeTime: string | null;
}

export interface BusinessHours {
  timezone: "Asia/Kolkata";
  days: Record<BusinessDayKey, BusinessDayHours>;
}

export interface BusinessHoursInput {
  timezone?: "Asia/Kolkata";
  days: Partial<Record<BusinessDayKey, Partial<BusinessDayHours>>>;
}

export interface CommunityOffer {
  enabled: boolean;
  title: string;
  description: string;
  discountPercent: number | null;
  couponCode: string;
}

export interface CommunityOfferInput {
  enabled?: boolean;
  title?: string;
  description?: string;
  discountPercent?: number | null;
  couponCode?: string | null;
}

export interface PublicCommunityOffer {
  enabled: true;
  title: string;
  description?: string;
  discountPercent?: number;
  couponCode?: string;
}

/**
 * Strictly matches backend `PublicLinkedBusinessSummary` inside `GET /members`
 * and `GET /members/:id`. Never fabricates ownership, visibility, or approval fields.
 */
export type LocationSource = "gps" | "manual";

/**
 * Public-safe coarse location. NEVER includes `postalCode`, `latitude`, `longitude`, or `source`.
 */
export interface CoarseLocation {
  country: string;
  state: string;
  city: string;
  area: string;
}

/**
 * Owner-scoped full structured location (used ONLY on owner create/update/getMe/listMine endpoints).
 */
export interface OwnerLocation extends CoarseLocation {
  postalCode: string | null;
  latitude: number | null;
  longitude: number | null;
  source: LocationSource;
}

export interface PublicLinkedBusinessSummary {
  id: string;
  name: string;
  designation: string;
  category: string;
  kshetra?: string | null;
  location?: CoarseLocation | null;
  logoUrl: string;
  website: string;
  mapUrl?: string;
  isPrimary: boolean;
  businessHours: BusinessHours | null;
  communityOffer?: PublicCommunityOffer;
}

export interface Member {
  id: string;
  /** Backend-generated immutable MConnect Member ID (`MC-YYYY-XXXXXX`). */
  memberCode?: string | null;
  name: string;
  gotra: string;
  mobile: string;
  email: string;
  /** Legacy optional Indore Kshetra kept for backward compatibility. */
  kshetra: string;
  /** Public-safe coarse location ONLY (never coordinates or postalCode). */
  location?: CoarseLocation | null;
  /** Owner-scoped full location including private postalCode/coordinates (never public). */
  ownerLocation?: OwnerLocation | null;
  /** Legacy optional official ABMM ID preserved read-only. */
  abmmId: string;
  homeAddress: string;
  homeMapUrl: string;
  profilePhoto: string;
  businessName: string;
  designation: string;
  category: string;
  businessAddress: string;
  businessMapUrl: string;
  website: string;
  products: string[];
  cardTheme: CardThemeId;
  verified: boolean;
  isMobileVerified?: boolean;
  approvalStatus?: ApprovalStatus;
  rejectionReason?: string;
  visibility?: MemberVisibility;
  /** Read-only publicly eligible businesses linked via backend ownerMemberId/ownerUserId. */
  linkedBusinesses?: PublicLinkedBusinessSummary[];
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface BusinessQrStatus {
  businessId: string;
  hasQr: boolean;
  qrPayload: string | null;
  isScannable: boolean;
}

export type QrScanSource = "mobile_app" | "web_fallback" | "unknown";

export interface RecordQrScanPayload {
  clientEventId: string;
  source: QrScanSource;
  anonVisitorKey?: string;
}

export interface RecordQrScanResult {
  accepted: boolean;
  counted: boolean;
}

export type AnalyticsPreset = "today" | "7d" | "30d";

export interface AnalyticsRangeParams {
  preset?: AnalyticsPreset;
  from?: string;
  to?: string;
}

export interface DailyQrTrendPoint {
  date: string;
  qualifiedVisits: number;
  approximateUniqueVisitors: number;
}

export interface BusinessQrAnalytics {
  businessId: string;
  timezone: string;
  range: { from: string; to: string };
  summary: {
    qualifiedVisits: number;
    todayQualifiedVisits: number;
    averageDailyQualifiedVisits: number;
    averageDailyApproximateUniqueVisitors: number;
  };
  dailyTrend: DailyQrTrendPoint[];
  sourceBreakdown: {
    mobile_app: number;
    web_fallback: number;
    unknown: number;
  };
  retentionDays: number;
  retention: {
    retentionDays: number;
    partiallyRetained: boolean;
    earliestAvailableAt: string;
    requestedFrom: string;
    effectiveFrom: string;
    retainedDayCount: number;
  };
}

export interface BusinessQrScanItem {
  id: string;
  occurredAt: string;
  source: QrScanSource;
}

export interface BusinessQrScansPage {
  businessId: string;
  timezone: string;
  range: { from: string; to: string };
  retentionDays: number;
  retention: {
    retentionDays: number;
    partiallyRetained: boolean;
    earliestAvailableAt: string;
    requestedFrom: string;
    effectiveFrom: string;
  };
  scans: BusinessQrScanItem[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPrevPage: boolean;
  };
}

export type QrScanAlertFrequency = "cooldown" | "daily_digest";

export interface BusinessNotificationPreferences {
  businessId: string;
  qrScanAlertsEnabled: boolean;
  qrScanAlertFrequency: QrScanAlertFrequency;
  cooldownMinutes: number;
}

export interface UpdateBusinessNotificationPayload {
  qrScanAlertsEnabled?: boolean;
  qrScanAlertFrequency?: QrScanAlertFrequency;
  cooldownMinutes?: number;
}

export interface Shop {
  id: string;
  name: string;
  designation: string;
  category: string;
  kshetra: string;
  /** Public-safe coarse location ONLY. */
  location?: CoarseLocation | null;
  /** Owner-scoped full location including private postalCode/coordinates. */
  ownerLocation?: OwnerLocation | null;
  description: string;
  address: string;
  mapUrl: string;
  website: string;
  logoUrl: string;
  products: string[];
  mobile: string;
  whatsappNumber: string;
  ownerName: string;
  ownerGotra?: string;
  ownerKshetra?: string;
  ownerLocationCoarse?: CoarseLocation | null;
  ownerProfilePhoto?: string;
  isPrimary?: boolean;
  isActive?: boolean;
  approvalStatus?: ApprovalStatus;
  rejectionReason?: string;
  visibility?: BusinessVisibility;
  businessHours?: BusinessHours | null;
  /** Full config returned on owner/admin endpoints (includes disabled drafts). */
  communityOffer?: CommunityOffer | null;
  /** Enabled-only offer returned on public directory / detail / QR endpoints. */
  publicCommunityOffer?: PublicCommunityOffer | null;
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface MemberProfilePayload {
  fullName: string;
  gotra: string;
  kshetra?: string;
  location?: OwnerLocation;
  mobile?: string | null;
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
  };
  visibility?: Partial<MemberVisibility>;
}

export interface BusinessPayload {
  name: string;
  designation?: string;
  category: string;
  kshetra?: string;
  location?: OwnerLocation;
  description?: string;
  address?: string;
  mapUrl?: string;
  website?: string;
  logoUrl?: string;
  products?: string[];
  businessPhone?: string | null;
  whatsappNumber?: string | null;
  visibility?: Partial<BusinessVisibility>;
  businessHours?: BusinessHoursInput;
  communityOffer?: CommunityOfferInput;
}

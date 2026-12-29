import AsyncStorage from "@react-native-async-storage/async-storage";
import { uuid } from "expo-modules-core";
import { router } from "expo-router";
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ApiError,
  authApi,
  businessesApi,
  membersApi,
  resolveApiBaseUrl,
} from "@/services/api";
import type {
  AnalyticsRangeParams,
  AuthUser,
  BusinessNotificationPreferences,
  BusinessPayload,
  BusinessQrAnalytics,
  BusinessQrScansPage,
  BusinessQrStatus,
  CardThemeId,
  Member,
  MemberProfilePayload,
  QrScanSource,
  RecordQrScanResult,
  Shop,
  UpdateBusinessNotificationPayload,
} from "@/types/mconnect";
import {
  createAnonVisitorKeyManager,
  executeScanTrackingWithRetry,
  generateSecureUuidV4,
} from "@/utils/qrScan";

const STORAGE_KEY_AUTH = "mconnect_android_auth_session_v2";

interface PersistedAuthSession {
  accessToken: string;
  user: AuthUser;
}

export type DirectoryDetailTarget =
  | { type: "member"; member: Member }
  | { type: "shop"; shop: Shop };

interface MConnectContextValue {
  isHydrated: boolean;
  apiBaseUrl: string;
  isLoadingDirectory: boolean;
  directoryError: string | null;
  members: Member[];
  shops: Shop[];
  myBusinesses: Shop[];
  authUser: AuthUser | null;
  ownProfile: Member | null;
  isAuthenticated: boolean;
  hasSkippedAuthGate: boolean;
  enterGuestMode: () => void;
  isAdmin: boolean;
  displayName: string;
  authPromptMessage: string | null;
  setAuthPromptMessage: (msg: string | null) => void;
  refreshDirectory: () => Promise<void>;
  refreshOwnAccount: () => Promise<void>;
  sendOtp: (
    email: string,
    purpose: "login" | "registration"
  ) => Promise<{ expiresInSeconds: number; resendCooldownSeconds: number }>;
  verifyOtp: (input: {
    email: string;
    code: string;
    purpose: "login" | "registration";
    mobile?: string;
  }) => Promise<{ isNewUser: boolean; hasProfile: boolean }>;
  logout: () => Promise<void>;
  saveOwnProfile: (payload: MemberProfilePayload) => Promise<Member>;
  updateOwnCardTheme: (cardTheme: CardThemeId) => Promise<void>;
  resubmitOwnProfile: () => Promise<Member>;
  createBusiness: (payload: BusinessPayload) => Promise<Shop>;
  updateBusiness: (
    businessId: string,
    payload: Partial<BusinessPayload>
  ) => Promise<Shop>;
  archiveBusiness: (businessId: string) => Promise<void>;
  resubmitBusiness: (businessId: string) => Promise<Shop>;
  getBusinessQr: (businessId: string) => Promise<BusinessQrStatus>;
  generateBusinessQr: (businessId: string) => Promise<BusinessQrStatus>;
  regenerateBusinessQr: (businessId: string) => Promise<BusinessQrStatus>;
  businessQrMap: Record<string, BusinessQrStatus>;
  resolvePublicQrToken: (token: string) => Promise<Shop>;
  createScanEventId: () => string;
  recordQrScan: (
    token: string,
    clientEventId: string,
    source?: QrScanSource
  ) => Promise<RecordQrScanResult | null>;
  getBusinessAnalytics: (
    businessId: string,
    params?: AnalyticsRangeParams
  ) => Promise<BusinessQrAnalytics>;
  listBusinessScans: (
    businessId: string,
    params?: AnalyticsRangeParams & {
      source?: QrScanSource;
      page?: number;
      limit?: number;
    }
  ) => Promise<BusinessQrScansPage>;
  getBusinessNotifications: (
    businessId: string
  ) => Promise<BusinessNotificationPreferences>;
  updateBusinessNotifications: (
    businessId: string,
    payload: UpdateBusinessNotificationPayload
  ) => Promise<BusinessNotificationPreferences>;
  isBusinessOwnedByUser: (shop: Shop) => boolean;
  openAuthModal: (promptMessage?: string) => void;
  openProfileModal: (memberToEdit?: Member | null) => void;
  openBusinessModal: (shopToEdit?: Shop | null) => void;
  selectedCardMemberId: string | null;
  setSelectedCardMemberId: (id: string | null) => void;
  isLoginModalOpen: boolean;
  setIsLoginModalOpen: (open: boolean) => void;
  isJoinModalOpen: boolean;
  setIsJoinModalOpen: (open: boolean) => void;
  isRegisterShopOpen: boolean;
  setIsRegisterShopOpen: (open: boolean) => void;
  editingMember: Member | null;
  setEditingMember: (member: Member | null) => void;
  editingShop: Shop | null;
  setEditingShop: (shop: Shop | null) => void;
  detailTarget: DirectoryDetailTarget | null;
  openMemberDetail: (member: Member) => void;
  openShopDetail: (shop: Shop) => void;
  closeDirectoryDetail: () => void;
}

interface DirectoryFilterContextValue {
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  selectedKshetra: string;
  setSelectedKshetra: (k: string) => void;
  selectedCity: string;
  setSelectedCity: (c: string) => void;
  selectedState: string;
  setSelectedState: (s: string) => void;
  selectedArea: string;
  setSelectedArea: (a: string) => void;
  selectedCategory: string;
  setSelectedCategory: (c: string) => void;
  resetFilters: () => void;
}

const MConnectContext = createContext<MConnectContextValue | null>(null);
const DirectoryFilterContext =
  createContext<DirectoryFilterContextValue | null>(null);

export function MConnectProvider({ children }: { children: React.ReactNode }) {
  const [isHydrated, setIsHydrated] = useState(false);
  const [isLoadingDirectory, setIsLoadingDirectory] = useState(false);
  const [directoryError, setDirectoryError] = useState<string | null>(null);

  const [members, setMembers] = useState<Member[]>([]);
  const [shops, setShops] = useState<Shop[]>([]);
  const [myBusinesses, setMyBusinesses] = useState<Shop[]>([]);
  const [businessQrMap, setBusinessQrMap] = useState<
    Record<string, BusinessQrStatus>
  >({});
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [ownProfile, setOwnProfile] = useState<Member | null>(null);
  const [hasSkippedAuthGate, setHasSkippedAuthGate] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedKshetra, setSelectedKshetra] = useState("All Kshetra");
  const [selectedCity, setSelectedCity] = useState("");
  const [selectedState, setSelectedState] = useState("");
  const [selectedArea, setSelectedArea] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All Categories");

  const [selectedCardMemberId, setSelectedCardMemberId] = useState<
    string | null
  >(null);
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);
  const [authPromptMessage, setAuthPromptMessage] = useState<string | null>(
    null
  );
  const [isJoinModalOpen, setIsJoinModalOpen] = useState(false);
  const [isRegisterShopOpen, setIsRegisterShopOpen] = useState(false);
  const [editingMember, setEditingMember] = useState<Member | null>(null);
  const [editingShop, setEditingShop] = useState<Shop | null>(null);
  const [detailTarget, setDetailTarget] =
    useState<DirectoryDetailTarget | null>(null);

  const tokenRef = useRef<string | null>(null);
  tokenRef.current = accessToken;
  const businessQrMapRef = useRef<Record<string, BusinessQrStatus>>({});
  businessQrMapRef.current = businessQrMap;
  const anonVisitorManager = useMemo(
    () =>
      createAnonVisitorKeyManager(AsyncStorage, () =>
        generateSecureUuidV4(() => uuid.v4())
      ),
    []
  );

  const persistAuthSession = useCallback(
    async (session: PersistedAuthSession | null) => {
      if (!session) {
        await AsyncStorage.removeItem(STORAGE_KEY_AUTH).catch(() => {});
        return;
      }
      await AsyncStorage.setItem(
        STORAGE_KEY_AUTH,
        JSON.stringify(session)
      ).catch(() => {});
    },
    []
  );

  const clearSessionState = useCallback(async () => {
    tokenRef.current = null;
    setAccessToken(null);
    setAuthUser(null);
    setOwnProfile(null);
    setMyBusinesses([]);
    setBusinessQrMap({});
    await persistAuthSession(null);
  }, [persistAuthSession]);

  const refreshAuthSession = useCallback(async (): Promise<string> => {
    const refreshed = await authApi.refresh();
    tokenRef.current = refreshed.accessToken;
    setAccessToken(refreshed.accessToken);
    setAuthUser(refreshed.user);
    await persistAuthSession({
      accessToken: refreshed.accessToken,
      user: refreshed.user,
    });
    return refreshed.accessToken;
  }, [persistAuthSession]);

  const withAccessToken = useCallback(
    async <T,>(fn: (token: string) => Promise<T>): Promise<T> => {
      const current = tokenRef.current;
      if (!current) {
        throw new ApiError(
          "Continue karne ke liye pehle Email OTP se login karein.",
          401,
          "UNAUTHORIZED"
        );
      }

      try {
        return await fn(current);
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          try {
            const nextToken = await refreshAuthSession();
            return await fn(nextToken);
          } catch {
            await clearSessionState();
            setHasSkippedAuthGate(false);
            setAuthPromptMessage(
              "Session expire ho gaya hai. Please Email OTP se dubara login karein."
            );
            router.replace("/(auth)/login");
            throw new ApiError(
              "Session expire ho gaya hai. Please dubara login karein.",
              401,
              "SESSION_EXPIRED"
            );
          }
        }
        throw err;
      }
    },
    [clearSessionState, refreshAuthSession]
  );

  const loadAccountResources = useCallback(
    async (token: string, userEmail: string) => {
      let profile: Member | null = null;
      try {
        profile = await membersApi.getMe(token, userEmail);
        setOwnProfile(profile);
      } catch (err) {
        if (err instanceof ApiError && err.status === 404) {
          setOwnProfile(null);
        }
      }

      try {
        const mine = await businessesApi.listMine(token);
        setMyBusinesses(mine);
      } catch {
        setMyBusinesses([]);
      }

      return profile;
    },
    []
  );

  const refreshDirectory = useCallback(async () => {
    setIsLoadingDirectory(true);
    setDirectoryError(null);
    try {
      const locationParams = {
        kshetra:
          selectedKshetra !== "All Kshetra" ? selectedKshetra : undefined,
        city: selectedCity.trim() || undefined,
        state: selectedState.trim() || undefined,
        area: selectedArea.trim() || undefined,
        page: 1,
        limit: 50,
      };
      const [membersRes, businessesRes] = await Promise.all([
        membersApi.listPublic(locationParams),
        businessesApi.listPublic(locationParams),
      ]);
      setMembers(membersRes.members);
      setShops(businessesRes.businesses);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : "Directory data load nahi ho paaya.";
      setDirectoryError(msg);
    } finally {
      setIsLoadingDirectory(false);
    }
  }, [selectedKshetra, selectedCity, selectedState, selectedArea]);

  const refreshOwnAccount = useCallback(async () => {
    if (!tokenRef.current) return;
    await withAccessToken(async (token) => {
      const meRes = await authApi.me(token);
      setAuthUser(meRes.user);
      await persistAuthSession({ accessToken: token, user: meRes.user });
      await loadAccountResources(token, meRes.user.email);

      const loadedQrIds = Object.keys(businessQrMapRef.current);
      if (loadedQrIds.length > 0) {
        const refreshedQrEntries = await Promise.all(
          loadedQrIds.map(async (bizId) => {
            try {
              const qr = await businessesApi.getMyQr(token, bizId);
              return [bizId, qr] as const;
            } catch {
              return null;
            }
          })
        );
        setBusinessQrMap((prev) => {
          const next = { ...prev };
          for (const entry of refreshedQrEntries) {
            if (entry) {
              next[entry[0]] = entry[1];
            }
          }
          return next;
        });
      }
    });
  }, [loadAccountResources, persistAuthSession, withAccessToken]);

  useEffect(() => {
    let mounted = true;

    async function bootstrapApp() {
      const publicPromise = refreshDirectory();

      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY_AUTH);
        if (raw && mounted) {
          const parsed = JSON.parse(raw) as PersistedAuthSession;
          if (parsed?.accessToken) {
            try {
              const meRes = await authApi.me(parsed.accessToken);
              if (!mounted) return;
              tokenRef.current = parsed.accessToken;
              setAccessToken(parsed.accessToken);
              setAuthUser(meRes.user);
              await loadAccountResources(parsed.accessToken, meRes.user.email);
            } catch {
              try {
                const refreshed = await authApi.refresh();
                if (!mounted) return;
                tokenRef.current = refreshed.accessToken;
                setAccessToken(refreshed.accessToken);
                setAuthUser(refreshed.user);
                await persistAuthSession({
                  accessToken: refreshed.accessToken,
                  user: refreshed.user,
                });
                await loadAccountResources(
                  refreshed.accessToken,
                  refreshed.user.email
                );
              } catch {
                if (mounted) {
                  await clearSessionState();
                }
              }
            }
          }
        }
      } catch {
        if (mounted) {
          await clearSessionState();
        }
      } finally {
        await publicPromise;
        if (mounted) {
          setIsHydrated(true);
        }
      }
    }

    bootstrapApp();
    return () => {
      mounted = false;
    };
  }, [
    clearSessionState,
    loadAccountResources,
    persistAuthSession,
    refreshDirectory,
  ]);

  const sendOtp = useCallback(
    async (email: string, purpose: "login" | "registration") => {
      return authApi.sendOtp(email, purpose);
    },
    []
  );

  const verifyOtp = useCallback(
    async (input: {
      email: string;
      code: string;
      purpose: "login" | "registration";
      mobile?: string;
    }) => {
      const res = await authApi.verifyOtp(input);
      tokenRef.current = res.accessToken;
      setAccessToken(res.accessToken);
      setAuthUser(res.user);
      setHasSkippedAuthGate(false);
      await persistAuthSession({
        accessToken: res.accessToken,
        user: res.user,
      });
      const profile = await loadAccountResources(res.accessToken, res.user.email);
      await refreshDirectory();
      return {
        isNewUser: Boolean(res.isNewUser),
        hasProfile: Boolean(profile),
      };
    },
    [loadAccountResources, persistAuthSession, refreshDirectory]
  );

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } catch {
      // Clear local credentials even if network logout call fails
    }
    await clearSessionState();
    setHasSkippedAuthGate(false);
    setIsLoginModalOpen(false);
    setIsJoinModalOpen(false);
    setIsRegisterShopOpen(false);
    setSelectedCardMemberId(null);
  }, [clearSessionState]);

  const enterGuestMode = useCallback(() => {
    setHasSkippedAuthGate(true);
  }, []);

  const saveOwnProfile = useCallback(
    async (payload: MemberProfilePayload) => {
      const saved = await withAccessToken((token) =>
        ownProfile
          ? membersApi.updateProfile(token, payload, authUser?.email || "")
          : membersApi.createProfile(token, payload, authUser?.email || "")
      );
      setOwnProfile(saved);
      await refreshDirectory();
      return saved;
    },
    [authUser?.email, ownProfile, refreshDirectory, withAccessToken]
  );

  const updateOwnCardTheme = useCallback(
    async (cardTheme: CardThemeId) => {
      if (!ownProfile) return;
      const updated = await withAccessToken((token) =>
        membersApi.updateProfile(token, { cardTheme }, authUser?.email || "")
      );
      setOwnProfile(updated);
      setMembers((prev) =>
        prev.map((m) => (m.id === updated.id ? { ...m, cardTheme } : m))
      );
    },
    [authUser?.email, ownProfile, withAccessToken]
  );

  const resubmitOwnProfile = useCallback(async () => {
    const updated = await withAccessToken((token) =>
      membersApi.resubmitProfile(token, authUser?.email || "")
    );
    setOwnProfile(updated);
    return updated;
  }, [authUser?.email, withAccessToken]);

  const createBusiness = useCallback(
    async (payload: BusinessPayload) => {
      const created = await withAccessToken((token) =>
        businessesApi.create(token, payload)
      );
      setMyBusinesses((prev) => [created, ...prev]);
      await refreshDirectory();
      return created;
    },
    [refreshDirectory, withAccessToken]
  );

  const updateBusiness = useCallback(
    async (businessId: string, payload: Partial<BusinessPayload>) => {
      const updated = await withAccessToken(async (token) => {
        const saved = await businessesApi.updateMine(token, businessId, payload);
        try {
          const qr = await businessesApi.getMyQr(token, businessId);
          setBusinessQrMap((prev) => ({ ...prev, [businessId]: qr }));
        } catch {
          // Non-blocking read-only QR state sync (never regenerate or fail save)
        }
        return saved;
      });
      setMyBusinesses((prev) =>
        prev.map((b) => (b.id === businessId ? updated : b))
      );
      await refreshDirectory();
      return updated;
    },
    [refreshDirectory, withAccessToken]
  );

  const archiveBusiness = useCallback(
    async (businessId: string) => {
      await withAccessToken((token) =>
        businessesApi.archiveMine(token, businessId)
      );
      setMyBusinesses((prev) => prev.filter((b) => b.id !== businessId));
      setShops((prev) => prev.filter((b) => b.id !== businessId));
      setBusinessQrMap((prev) => {
        if (!(businessId in prev)) return prev;
        const next = { ...prev };
        delete next[businessId];
        return next;
      });
    },
    [withAccessToken]
  );

  const resubmitBusiness = useCallback(
    async (businessId: string) => {
      const updated = await withAccessToken(async (token) => {
        const saved = await businessesApi.resubmitMine(token, businessId);
        try {
          const qr = await businessesApi.getMyQr(token, businessId);
          setBusinessQrMap((prev) => ({ ...prev, [businessId]: qr }));
        } catch {
          // Non-blocking read-only QR state sync (never regenerate or fail resubmit)
        }
        return saved;
      });
      setMyBusinesses((prev) =>
        prev.map((b) => (b.id === businessId ? updated : b))
      );
      return updated;
    },
    [withAccessToken]
  );

  const getBusinessQr = useCallback(
    async (businessId: string) => {
      const qr = await withAccessToken((token) =>
        businessesApi.getMyQr(token, businessId)
      );
      setBusinessQrMap((prev) => ({ ...prev, [businessId]: qr }));
      return qr;
    },
    [withAccessToken]
  );

  const generateBusinessQr = useCallback(
    async (businessId: string) => {
      const qr = await withAccessToken((token) =>
        businessesApi.generateMyQr(token, businessId)
      );
      setBusinessQrMap((prev) => ({ ...prev, [businessId]: qr }));
      return qr;
    },
    [withAccessToken]
  );

  const regenerateBusinessQr = useCallback(
    async (businessId: string) => {
      const qr = await withAccessToken((token) =>
        businessesApi.regenerateMyQr(token, businessId)
      );
      setBusinessQrMap((prev) => ({ ...prev, [businessId]: qr }));
      return qr;
    },
    [withAccessToken]
  );

  const resolvePublicQrToken = useCallback(
    (token: string) => businessesApi.resolveByQrToken(token),
    []
  );

  const createScanEventId = useCallback(
    () => generateSecureUuidV4(() => uuid.v4()),
    []
  );

  const recordQrScan = useCallback(
    async (
      qrToken: string,
      clientEventId: string,
      source: QrScanSource = "mobile_app"
    ): Promise<RecordQrScanResult | null> =>
      executeScanTrackingWithRetry({
        qrToken,
        clientEventId,
        source,
        getAccessToken: () => tokenRef.current,
        refreshAccessToken: refreshAuthSession,
        onAuthInvalid: async () => {
          await clearSessionState();
        },
        getAnonVisitorKey: () => anonVisitorManager.getOrCreate(),
        sendScanRequest: (token, payload, accessToken) =>
          businessesApi.recordQrScan(token, payload, accessToken),
      }),
    [anonVisitorManager, clearSessionState, refreshAuthSession]
  );

  const getBusinessAnalytics = useCallback(
    (businessId: string, params?: AnalyticsRangeParams) =>
      withAccessToken((token) =>
        businessesApi.getMyAnalytics(token, businessId, params)
      ),
    [withAccessToken]
  );

  const listBusinessScans = useCallback(
    (
      businessId: string,
      params?: AnalyticsRangeParams & {
        source?: QrScanSource;
        page?: number;
        limit?: number;
      }
    ) =>
      withAccessToken((token) =>
        businessesApi.listMyScans(token, businessId, params)
      ),
    [withAccessToken]
  );

  const getBusinessNotifications = useCallback(
    (businessId: string) =>
      withAccessToken((token) =>
        businessesApi.getMyNotifications(token, businessId)
      ),
    [withAccessToken]
  );

  const updateBusinessNotifications = useCallback(
    (businessId: string, payload: UpdateBusinessNotificationPayload) =>
      withAccessToken((token) =>
        businessesApi.updateMyNotifications(token, businessId, payload)
      ),
    [withAccessToken]
  );

  const isBusinessOwnedByUser = useCallback(
    (shop: Shop) => myBusinesses.some((mine) => mine.id === shop.id),
    [myBusinesses]
  );

  const openAuthModal = useCallback((promptMessage?: string) => {
    setAuthPromptMessage(promptMessage || null);
    if (tokenRef.current) {
      setIsLoginModalOpen(true);
    } else {
      router.push("/(auth)/login");
    }
  }, []);

  const openProfileModal = useCallback(
    (memberToEdit?: Member | null) => {
      if (!tokenRef.current) {
        openAuthModal(
          "Directory profile create ya update karne ke liye pehle Email OTP se login karein."
        );
        return;
      }
      setEditingMember(memberToEdit ?? ownProfile);
      setIsJoinModalOpen(true);
    },
    [openAuthModal, ownProfile]
  );

  const openBusinessModal = useCallback(
    (shopToEdit?: Shop | null) => {
      if (!tokenRef.current) {
        openAuthModal(
          "Shop / Business register karne ke liye pehle Email OTP se login karein."
        );
        return;
      }
      if (!ownProfile && !shopToEdit) {
        setAuthPromptMessage(
          "Business register karne se pehle apna Sadasya (Member) profile complete karein."
        );
        setEditingMember(null);
        setIsJoinModalOpen(true);
        return;
      }
      setEditingShop(shopToEdit ?? null);
      setIsRegisterShopOpen(true);
    },
    [openAuthModal, ownProfile]
  );

  const resetFilters = useCallback(() => {
    setSearchQuery("");
    setSelectedKshetra("All Kshetra");
    setSelectedCity("");
    setSelectedState("");
    setSelectedArea("");
    setSelectedCategory("All Categories");
  }, []);

  const openMemberDetail = useCallback((member: Member) => {
    setDetailTarget({ type: "member", member });
  }, []);

  const openShopDetail = useCallback((shop: Shop) => {
    setDetailTarget({ type: "shop", shop });
  }, []);

  const closeDirectoryDetail = useCallback(() => {
    setDetailTarget(null);
  }, []);

  const isAuthenticated = Boolean(authUser && accessToken);
  const displayName = ownProfile?.name || authUser?.email?.split("@")[0] || "";
  const apiBaseUrl = useMemo(() => resolveApiBaseUrl(), []);

  const value = useMemo<MConnectContextValue>(
    () => ({
      isHydrated,
      apiBaseUrl,
      isLoadingDirectory,
      directoryError,
      members,
      shops,
      myBusinesses,
      authUser,
      ownProfile,
      isAuthenticated,
      hasSkippedAuthGate,
      enterGuestMode,
      isAdmin: authUser?.role === "directory_admin",
      displayName,
      authPromptMessage,
      setAuthPromptMessage,
      refreshDirectory,
      refreshOwnAccount,
      sendOtp,
      verifyOtp,
      logout,
      saveOwnProfile,
      updateOwnCardTheme,
      resubmitOwnProfile,
      createBusiness,
      updateBusiness,
      archiveBusiness,
      resubmitBusiness,
      getBusinessQr,
      generateBusinessQr,
      regenerateBusinessQr,
      businessQrMap,
      resolvePublicQrToken,
      createScanEventId,
      recordQrScan,
      getBusinessAnalytics,
      listBusinessScans,
      getBusinessNotifications,
      updateBusinessNotifications,
      isBusinessOwnedByUser,
      openAuthModal,
      openProfileModal,
      openBusinessModal,
      selectedCardMemberId,
      setSelectedCardMemberId,
      isLoginModalOpen,
      setIsLoginModalOpen,
      isJoinModalOpen,
      setIsJoinModalOpen,
      isRegisterShopOpen,
      setIsRegisterShopOpen,
      editingMember,
      setEditingMember,
      editingShop,
      setEditingShop,
      detailTarget,
      openMemberDetail,
      openShopDetail,
      closeDirectoryDetail,
    }),
    [
      isHydrated,
      apiBaseUrl,
      isLoadingDirectory,
      directoryError,
      members,
      shops,
      myBusinesses,
      authUser,
      ownProfile,
      isAuthenticated,
      hasSkippedAuthGate,
      enterGuestMode,
      displayName,
      authPromptMessage,
      refreshDirectory,
      refreshOwnAccount,
      sendOtp,
      verifyOtp,
      logout,
      saveOwnProfile,
      updateOwnCardTheme,
      resubmitOwnProfile,
      createBusiness,
      updateBusiness,
      archiveBusiness,
      resubmitBusiness,
      getBusinessQr,
      generateBusinessQr,
      regenerateBusinessQr,
      businessQrMap,
      resolvePublicQrToken,
      createScanEventId,
      recordQrScan,
      getBusinessAnalytics,
      listBusinessScans,
      getBusinessNotifications,
      updateBusinessNotifications,
      isBusinessOwnedByUser,
      openAuthModal,
      openProfileModal,
      openBusinessModal,
      selectedCardMemberId,
      isLoginModalOpen,
      isJoinModalOpen,
      isRegisterShopOpen,
      editingMember,
      editingShop,
      detailTarget,
      openMemberDetail,
      openShopDetail,
      closeDirectoryDetail,
    ]
  );

  const filterValue = useMemo<DirectoryFilterContextValue>(
    () => ({
      searchQuery,
      setSearchQuery,
      selectedKshetra,
      setSelectedKshetra,
      selectedCity,
      setSelectedCity,
      selectedState,
      setSelectedState,
      selectedArea,
      setSelectedArea,
      selectedCategory,
      setSelectedCategory,
      resetFilters,
    }),
    [
      searchQuery,
      selectedKshetra,
      selectedCity,
      selectedState,
      selectedArea,
      selectedCategory,
      resetFilters,
    ]
  );

  return (
    <MConnectContext.Provider value={value}>
      <DirectoryFilterContext.Provider value={filterValue}>
        {children}
      </DirectoryFilterContext.Provider>
    </MConnectContext.Provider>
  );
}

export function useMConnect(): MConnectContextValue {
  const ctx = useContext(MConnectContext);
  if (!ctx) {
    throw new Error("useMConnect must be used within an MConnectProvider");
  }
  return ctx;
}

export function useDirectoryFilters(): DirectoryFilterContextValue {
  const ctx = useContext(DirectoryFilterContext);
  if (!ctx) {
    throw new Error("useDirectoryFilters must be used within an MConnectProvider");
  }
  return ctx;
}

import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { MCONNECT_COLORS } from "@/constants/mconnect";
import { useMConnect } from "@/context/MConnectContext";
import type {
  AnalyticsPreset,
  AnalyticsRangeParams,
  BusinessNotificationPreferences,
  BusinessQrAnalytics,
  BusinessQrScanItem,
  BusinessQrScansPage,
  QrScanAlertFrequency,
  QrScanSource,
} from "@/types/mconnect";
import {
  getCurrentIstDateString,
  parseValidCooldownMinutes,
  validateAnalyticsCustomRange,
} from "@/utils/qrScan";

type RangeMode = AnalyticsPreset | "custom";

const RANGE_OPTIONS: Array<{ id: RangeMode; label: string }> = [
  { id: "today", label: "Today" },
  { id: "7d", label: "7 Days" },
  { id: "30d", label: "30 Days" },
  { id: "custom", label: "Custom" },
];

const SOURCE_FILTERS: Array<{ id: "all" | QrScanSource; label: string }> = [
  { id: "all", label: "All Sources" },
  { id: "mobile_app", label: "Mobile App" },
  { id: "web_fallback", label: "Web Link" },
];

const COOLDOWN_PRESETS = [
  { minutes: 15, label: "15m" },
  { minutes: 30, label: "30m" },
  { minutes: 60, label: "1h" },
  { minutes: 240, label: "4h" },
  { minutes: 1440, label: "24h" },
];

function formatShortYmd(ymd: string): string {
  const parts = ymd.split("-");
  if (parts.length !== 3) return ymd;
  const monthNames = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
  ];
  const mIdx = Number(parts[1]) - 1;
  const month = monthNames[mIdx] || parts[1];
  return `${parts[2]} ${month}`;
}

function formatScanTimestamp(iso: string): string {
  try {
    const dt = new Date(iso);
    if (Number.isNaN(dt.getTime())) return iso;
    return dt.toLocaleString("en-IN", {
      timeZone: "Asia/Kolkata",
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });
  } catch {
    return iso;
  }
}

function formatSourceLabel(source: QrScanSource): string {
  if (source === "mobile_app") return "Mobile App";
  if (source === "web_fallback") return "Web Fallback";
  return "Unknown";
}

export default function ScanAlertsScreen() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ businessId?: string }>();
  const {
    isAuthenticated,
    myBusinesses,
    openAuthModal,
    openBusinessModal,
    getBusinessAnalytics,
    listBusinessScans,
    getBusinessNotifications,
    updateBusinessNotifications,
  } = useMConnect();

  const todayIst = useMemo(() => getCurrentIstDateString(), []);
  const initialBizId =
    typeof params.businessId === "string" && params.businessId.trim()
      ? params.businessId.trim()
      : myBusinesses[0]?.id || "";

  const [selectedBusinessId, setSelectedBusinessId] = useState(initialBizId);
  const [rangeMode, setRangeMode] = useState<RangeMode>("7d");
  const [customFromInput, setCustomFromInput] = useState(todayIst);
  const [customToInput, setCustomToInput] = useState(todayIst);
  const [appliedCustomRange, setAppliedCustomRange] = useState<{
    from: string;
    to: string;
  }>({ from: todayIst, to: todayIst });
  const [customRangeError, setCustomRangeError] = useState<string | null>(null);
  const [sourceFilter, setSourceFilter] = useState<"all" | QrScanSource>("all");

  const [analytics, setAnalytics] = useState<BusinessQrAnalytics | null>(null);
  const [scansPage, setScansPage] = useState<BusinessQrScansPage | null>(null);
  const [scanItems, setScanItems] = useState<BusinessQrScanItem[]>([]);
  const [savedAlerts, setSavedAlerts] =
    useState<BusinessNotificationPreferences | null>(null);
  const [draftEnabled, setDraftEnabled] = useState(false);
  const [draftFrequency, setDraftFrequency] =
    useState<QrScanAlertFrequency>("cooldown");
  const [draftCooldownText, setDraftCooldownText] = useState("60");

  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [isLoadingScans, setIsLoadingScans] = useState(false);
  const [isSavingAlerts, setIsSavingAlerts] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const [loadError, setLoadError] = useState<string | null>(null);
  const [alertFeedback, setAlertFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const requestSeqRef = useRef(0);
  const scanFilterSeqRef = useRef(0);
  const sourceFilterRef = useRef<"all" | QrScanSource>("all");
  sourceFilterRef.current = sourceFilter;

  const activeRangeQuery: AnalyticsRangeParams = useMemo(
    () =>
      rangeMode === "custom"
        ? { from: appliedCustomRange.from, to: appliedCustomRange.to }
        : { preset: rangeMode },
    [appliedCustomRange.from, appliedCustomRange.to, rangeMode]
  );

  // Sync valid selectedBusinessId when myBusinesses loads/changes
  useEffect(() => {
    if (myBusinesses.length === 0) {
      setSelectedBusinessId("");
      return;
    }
    const paramId =
      typeof params.businessId === "string" ? params.businessId.trim() : "";
    if (paramId && myBusinesses.some((b) => b.id === paramId)) {
      setSelectedBusinessId(paramId);
      return;
    }
    if (!myBusinesses.some((b) => b.id === selectedBusinessId)) {
      setSelectedBusinessId(myBusinesses[0].id);
    }
  }, [myBusinesses, params.businessId, selectedBusinessId]);

  const selectedShop = useMemo(
    () => myBusinesses.find((b) => b.id === selectedBusinessId) || null,
    [myBusinesses, selectedBusinessId]
  );

  const loadAllBusinessData = useCallback(
    async (
      bizId: string,
      rangeParams: AnalyticsRangeParams,
      activeSource: "all" | QrScanSource = sourceFilterRef.current
    ) => {
      if (!isAuthenticated || !bizId) return;

      requestSeqRef.current += 1;
      const reqId = requestSeqRef.current;
      setIsLoading(true);
      setLoadError(null);
      setAlertFeedback(null);

      try {
        const [analyticsRes, scansRes, notifRes] = await Promise.all([
          getBusinessAnalytics(bizId, rangeParams),
          listBusinessScans(bizId, {
            ...rangeParams,
            source: activeSource === "all" ? undefined : activeSource,
            page: 1,
            limit: 20,
          }),
          getBusinessNotifications(bizId),
        ]);

        if (requestSeqRef.current !== reqId) return;

        setAnalytics(analyticsRes);
        setScansPage(scansRes);
        setScanItems(scansRes.scans);
        setSavedAlerts(notifRes);
        setDraftEnabled(notifRes.qrScanAlertsEnabled);
        setDraftFrequency(notifRes.qrScanAlertFrequency);
        setDraftCooldownText(String(notifRes.cooldownMinutes));
      } catch (err) {
        if (requestSeqRef.current !== reqId) return;
        setLoadError(
          err instanceof Error
            ? err.message
            : "QR analytics load nahi ho paaye."
        );
      } finally {
        if (requestSeqRef.current === reqId) {
          setIsLoading(false);
        }
      }
    },
    [
      getBusinessAnalytics,
      getBusinessNotifications,
      isAuthenticated,
      listBusinessScans,
    ]
  );

  useEffect(() => {
    if (!isAuthenticated || !selectedBusinessId) return;
    loadAllBusinessData(
      selectedBusinessId,
      activeRangeQuery,
      sourceFilterRef.current
    );
  }, [
    isAuthenticated,
    selectedBusinessId,
    activeRangeQuery,
    loadAllBusinessData,
  ]);

  const handleRefresh = async () => {
    if (!selectedBusinessId) return;
    setRefreshing(true);
    try {
      await loadAllBusinessData(
        selectedBusinessId,
        activeRangeQuery,
        sourceFilter
      );
    } finally {
      setRefreshing(false);
    }
  };

  const handleSelectRangeMode = (nextMode: RangeMode) => {
    setCustomRangeError(null);
    setRangeMode(nextMode);
  };

  const handleApplyCustomRange = () => {
    const cleanFrom = customFromInput.trim();
    const cleanTo = customToInput.trim();
    const validationErr = validateAnalyticsCustomRange(cleanFrom, cleanTo);
    if (validationErr) {
      setCustomRangeError(validationErr);
      return;
    }
    setCustomRangeError(null);
    setAppliedCustomRange({ from: cleanFrom, to: cleanTo });
    setRangeMode("custom");
  };

  const handleSourceChange = async (nextSource: "all" | QrScanSource) => {
    setSourceFilter(nextSource);
    if (!selectedBusinessId || !isAuthenticated) return;

    scanFilterSeqRef.current += 1;
    const seq = scanFilterSeqRef.current;
    setIsLoadingScans(true);
    try {
      const res = await listBusinessScans(selectedBusinessId, {
        ...activeRangeQuery,
        source: nextSource === "all" ? undefined : nextSource,
        page: 1,
        limit: 20,
      });
      if (scanFilterSeqRef.current !== seq) return;
      setScansPage(res);
      setScanItems(res.scans);
    } catch {
      // Non-fatal: keep existing view cleanly
    } finally {
      if (scanFilterSeqRef.current === seq) {
        setIsLoadingScans(false);
      }
    }
  };

  const handleLoadMoreScans = async () => {
    if (
      !selectedBusinessId ||
      !scansPage?.pagination.hasNextPage ||
      isLoadingMore
    ) {
      return;
    }

    const nextPage = scansPage.pagination.page + 1;
    setIsLoadingMore(true);
    try {
      const res = await listBusinessScans(selectedBusinessId, {
        ...activeRangeQuery,
        source: sourceFilter === "all" ? undefined : sourceFilter,
        page: nextPage,
        limit: 20,
      });
      setScansPage(res);
      setScanItems((prev) => {
        const seen = new Set(prev.map((p) => p.id));
        const appended = res.scans.filter((item) => !seen.has(item.id));
        return [...prev, ...appended];
      });
    } catch {
      // Allow tapping Load More again safely
    } finally {
      setIsLoadingMore(false);
    }
  };

  const parsedCooldown = parseValidCooldownMinutes(draftCooldownText);

  const hasAlertChanges = useMemo(() => {
    if (!savedAlerts) return false;
    return (
      draftEnabled !== savedAlerts.qrScanAlertsEnabled ||
      draftFrequency !== savedAlerts.qrScanAlertFrequency ||
      (draftFrequency === "cooldown" &&
        parsedCooldown !== savedAlerts.cooldownMinutes)
    );
  }, [draftEnabled, draftFrequency, parsedCooldown, savedAlerts]);

  const handleSaveAlertPreferences = async () => {
    if (!selectedBusinessId || isSavingAlerts) return;
    if (draftEnabled && draftFrequency === "cooldown" && parsedCooldown === null) {
      setAlertFeedback({
        type: "error",
        text: "Cooldown minutes 15 se 1440 ke beech integer hona chahiye.",
      });
      return;
    }

    setIsSavingAlerts(true);
    setAlertFeedback(null);
    try {
      const payload = draftEnabled
        ? {
            qrScanAlertsEnabled: true,
            qrScanAlertFrequency: draftFrequency,
            ...(draftFrequency === "cooldown" && parsedCooldown !== null
              ? { cooldownMinutes: parsedCooldown }
              : {}),
          }
        : { qrScanAlertsEnabled: false };

      const updated = await updateBusinessNotifications(
        selectedBusinessId,
        payload
      );
      setSavedAlerts(updated);
      setDraftEnabled(updated.qrScanAlertsEnabled);
      setDraftFrequency(updated.qrScanAlertFrequency);
      setDraftCooldownText(String(updated.cooldownMinutes));
      setAlertFeedback({
        type: "success",
        text: updated.qrScanAlertsEnabled
          ? "Alert preferences save ho gayi hain. Email delivery backend worker & SMTP quota par depend karti hai."
          : "Alert preferences off save ho gayi hain.",
      });
    } catch (err) {
      setAlertFeedback({
        type: "error",
        text:
          err instanceof Error
            ? err.message
            : "Alert preferences save nahi ho payi.",
      });
    } finally {
      setIsSavingAlerts(false);
    }
  };

  const maxDailyVisits = useMemo(() => {
    if (!analytics?.dailyTrend?.length) return 1;
    return Math.max(
      1,
      ...analytics.dailyTrend.map((d) => d.qualifiedVisits || 0)
    );
  }, [analytics]);

  const trendPoints = analytics?.dailyTrend || [];
  const isScrollableTrend = trendPoints.length > 7;

  return (
    <View style={styles.screen}>
      <View
        style={[styles.headerBar, { paddingTop: Math.max(insets.top, 10) }]}
      >
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={20} color={MCONNECT_COLORS.text} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle}>Scan Alerts &amp; Analytics</Text>
          <Text style={styles.headerSub}>
            Qualified QR Visits &amp; Shop Alert Preferences
          </Text>
        </View>
        {selectedBusinessId ? (
          <Pressable
            onPress={() => router.push("/(tabs)/scanner")}
            style={styles.scanHeaderBtn}
          >
            <Ionicons name="qr-code" size={14} color={MCONNECT_COLORS.navy} />
            <Text style={styles.scanHeaderText}>Scan</Text>
          </Pressable>
        ) : null}
      </View>

      {!isAuthenticated ? (
        <View style={styles.centerWrap}>
          <View style={styles.emptyCard}>
            <View style={styles.iconCircle}>
              <Ionicons
                name="analytics-outline"
                size={32}
                color={MCONNECT_COLORS.navy}
              />
            </View>
            <Text style={styles.emptyTitle}>Login Required</Text>
            <Text style={styles.emptySub}>
              Apni shops ke QR scan footfalls aur email alert preferences manage
              karne ke liye Email OTP se login karein.
            </Text>
            <Pressable
              onPress={() =>
                openAuthModal(
                  "QR scan analytics aur email alert preferences dekhne ke liye login karein."
                )
              }
              style={styles.goldFullBtn}
            >
              <Text style={styles.goldBtnText}>Login with Email OTP</Text>
            </Pressable>
          </View>
        </View>
      ) : myBusinesses.length === 0 ? (
        <View style={styles.centerWrap}>
          <View style={styles.emptyCard}>
            <View style={styles.iconCircle}>
              <Ionicons
                name="storefront-outline"
                size={32}
                color={MCONNECT_COLORS.navy}
              />
            </View>
            <Text style={styles.emptyTitle}>Koi Registered Shop Nahi Hai</Text>
            <Text style={styles.emptySub}>
              Apni shop register karein aur Counter QR generate karke customer
              visits track karein.
            </Text>
            <Pressable
              onPress={() => openBusinessModal(null)}
              style={styles.goldFullBtn}
            >
              <Text style={styles.goldBtnText}>+ Register My Business</Text>
            </Pressable>
          </View>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              tintColor={MCONNECT_COLORS.navy}
            />
          }
        >
          {/* Business Picker */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipRow}
          >
            {myBusinesses.map((biz) => {
              const active = biz.id === selectedBusinessId;
              return (
                <Pressable
                  key={biz.id}
                  onPress={() => setSelectedBusinessId(biz.id)}
                  style={[
                    styles.shopChip,
                    active ? styles.shopChipActive : styles.shopChipIdle,
                  ]}
                >
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.shopChipText,
                      active
                        ? styles.shopChipTextActive
                        : styles.shopChipTextIdle,
                    ]}
                  >
                    {biz.name}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {selectedShop &&
          (selectedShop.approvalStatus !== "approved" ||
            selectedShop.isActive === false) ? (
            <View style={styles.noticeBanner}>
              <Ionicons
                name="information-circle"
                size={16}
                color={MCONNECT_COLORS.goldDark}
              />
              <Text style={styles.noticeText}>
                Yeh shop abhi{" "}
                {selectedShop.isActive === false
                  ? "archived"
                  : selectedShop.approvalStatus || "pending"}{" "}
                hai. Historical analytics dikhenge, par alerts aur public QR
                scannability approve/active hone par hi chalu honge.
              </Text>
            </View>
          ) : null}

          {/* Range Preset & Custom Date Bar */}
          <View style={styles.presetBar}>
            {RANGE_OPTIONS.map((opt) => {
              const active = rangeMode === opt.id;
              return (
                <Pressable
                  key={opt.id}
                  onPress={() => handleSelectRangeMode(opt.id)}
                  style={[styles.presetBtn, active && styles.presetBtnActive]}
                >
                  <Text
                    style={[
                      styles.presetText,
                      active && styles.presetTextActive,
                    ]}
                  >
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {rangeMode === "custom" ? (
            <View style={styles.customRangeCard}>
              <Text style={styles.prefLabel}>
                Custom IST Range (Max 90 days · YYYY-MM-DD)
              </Text>
              <View style={styles.customInputsRow}>
                <TextInput
                  value={customFromInput}
                  onChangeText={(t) => {
                    setCustomFromInput(t);
                    setCustomRangeError(null);
                  }}
                  placeholder="From YYYY-MM-DD"
                  placeholderTextColor="#94A3B8"
                  autoCapitalize="none"
                  autoCorrect={false}
                  style={styles.dateInput}
                />
                <TextInput
                  value={customToInput}
                  onChangeText={(t) => {
                    setCustomToInput(t);
                    setCustomRangeError(null);
                  }}
                  placeholder="To YYYY-MM-DD"
                  placeholderTextColor="#94A3B8"
                  autoCapitalize="none"
                  autoCorrect={false}
                  style={styles.dateInput}
                />
                <Pressable
                  onPress={handleApplyCustomRange}
                  style={styles.applyRangeBtn}
                >
                  <Text style={styles.applyRangeText}>Apply</Text>
                </Pressable>
              </View>
              {customRangeError ? (
                <Text style={styles.customErrorText}>{customRangeError}</Text>
              ) : null}
            </View>
          ) : null}

          {isLoading && !analytics ? (
            <View style={styles.loadingCard}>
              <ActivityIndicator size="large" color={MCONNECT_COLORS.navy} />
              <Text style={styles.loadingText}>
                QR Analytics &amp; Preferences load ho rahe hain...
              </Text>
            </View>
          ) : loadError ? (
            <View style={styles.errorCard}>
              <Ionicons
                name="alert-circle-outline"
                size={30}
                color={MCONNECT_COLORS.danger}
              />
              <Text style={styles.errorTitle}>Analytics Load Nahi Ho Paaya</Text>
              <Text style={styles.errorSub}>{loadError}</Text>
              <Pressable
                onPress={() =>
                  loadAllBusinessData(
                    selectedBusinessId,
                    activeRangeQuery,
                    sourceFilter
                  )
                }
                style={styles.retryBtn}
              >
                <Text style={styles.retryText}>Retry</Text>
              </Pressable>
            </View>
          ) : analytics ? (
            <>
              {/* Summary KPIs (2x2 Grid) */}
              <View style={styles.kpiGrid}>
                <View style={[styles.kpiCard, styles.kpiNavy]}>
                  <Text style={styles.kpiLabelDark}>Qualified QR Visits</Text>
                  <Text style={styles.kpiValueDark}>
                    {analytics.summary.qualifiedVisits}
                  </Text>
                </View>

                <View style={styles.kpiCard}>
                  <Text style={styles.kpiLabel}>Today&apos;s Visits (IST)</Text>
                  <Text style={styles.kpiValue}>
                    {analytics.summary.todayQualifiedVisits}
                  </Text>
                </View>

                <View style={styles.kpiCard}>
                  <Text style={styles.kpiLabel}>Avg Daily Visits</Text>
                  <Text style={styles.kpiValue}>
                    {analytics.summary.averageDailyQualifiedVisits}
                  </Text>
                </View>

                <View style={styles.kpiCard}>
                  <Text style={styles.kpiLabel}>Approx. Daily Unique</Text>
                  <Text style={styles.kpiValue}>
                    {analytics.summary.averageDailyApproximateUniqueVisitors}
                  </Text>
                </View>
              </View>

              <Text style={styles.semanticsNote}>
                Qualified QR visits (physical scan proof nahi) 60-min rolling
                dedupe ke saath ({analytics.range.from} se{" "}
                {analytics.range.to} IST). Approx. daily unique per-day estimate
                hai — days ko sum na karein.
              </Text>

              {analytics.retention.partiallyRetained ? (
                <View style={styles.noticeBanner}>
                  <Ionicons
                    name="time-outline"
                    size={15}
                    color={MCONNECT_COLORS.goldDark}
                  />
                  <Text style={styles.noticeText}>
                    {analytics.retentionDays}-day retention window ke kaaran
                    data {analytics.retention.effectiveFrom} se available hai.
                  </Text>
                </View>
              ) : null}

              {/* Daily Trend Card */}
              <View style={styles.sectionCard}>
                <View style={styles.sectionHeaderRow}>
                  <Text style={styles.sectionTitle}>Daily Visit Trend</Text>
                  <Text style={styles.sectionMeta}>
                    {trendPoints.length}d · {analytics.timezone}
                  </Text>
                </View>

                {isScrollableTrend ? (
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.barsScrollRow}
                  >
                    {trendPoints.map((pt) => {
                      const ratio = pt.qualifiedVisits / maxDailyVisits;
                      const barHeight =
                        pt.qualifiedVisits > 0
                          ? Math.max(10, Math.round(ratio * 76))
                          : 4;
                      return (
                        <View key={pt.date} style={styles.barColScroll}>
                          <Text style={styles.barCount}>
                            {pt.qualifiedVisits}
                          </Text>
                          <View style={styles.barTrack}>
                            <View
                              style={[
                                styles.barFill,
                                {
                                  height: barHeight,
                                  backgroundColor:
                                    pt.qualifiedVisits > 0
                                      ? MCONNECT_COLORS.navy
                                      : "#E2E8F0",
                                },
                              ]}
                            />
                          </View>
                          <Text style={styles.barDate}>
                            {formatShortYmd(pt.date)}
                          </Text>
                        </View>
                      );
                    })}
                  </ScrollView>
                ) : (
                  <View style={styles.barsWrap}>
                    {trendPoints.map((pt) => {
                      const ratio = pt.qualifiedVisits / maxDailyVisits;
                      const barHeight =
                        pt.qualifiedVisits > 0
                          ? Math.max(10, Math.round(ratio * 76))
                          : 4;
                      return (
                        <View key={pt.date} style={styles.barCol}>
                          <Text style={styles.barCount}>
                            {pt.qualifiedVisits}
                          </Text>
                          <View style={styles.barTrack}>
                            <View
                              style={[
                                styles.barFill,
                                {
                                  height: barHeight,
                                  backgroundColor:
                                    pt.qualifiedVisits > 0
                                      ? MCONNECT_COLORS.navy
                                      : "#E2E8F0",
                                },
                              ]}
                            />
                          </View>
                          <Text style={styles.barDate}>
                            {formatShortYmd(pt.date)}
                          </Text>
                        </View>
                      );
                    })}
                  </View>
                )}

                <View style={styles.sourceSummaryRow}>
                  <Text style={styles.sourceStat}>
                    Mobile App: {analytics.sourceBreakdown.mobile_app}
                  </Text>
                  <Text style={styles.sourceStat}>
                    Web Fallback: {analytics.sourceBreakdown.web_fallback}
                  </Text>
                  <Text style={styles.sourceStat}>
                    Unknown: {analytics.sourceBreakdown.unknown}
                  </Text>
                </View>
              </View>

              {/* Notification Preferences Card */}
              <View style={styles.sectionCard}>
                <View style={styles.sectionHeaderRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.sectionTitle}>
                      Shopkeeper Alert Preferences
                    </Text>
                    <Text style={styles.sectionMeta}>
                      Preference save hoti hai (delivery backend worker &amp;
                      SMTP setup par depend karti hai)
                    </Text>
                  </View>
                  <Switch
                    value={draftEnabled}
                    onValueChange={(val) => {
                      setDraftEnabled(val);
                      setAlertFeedback(null);
                    }}
                    trackColor={{
                      false: "#CBD5E1",
                      true: MCONNECT_COLORS.gold,
                    }}
                    thumbColor={MCONNECT_COLORS.navy}
                  />
                </View>

                {draftEnabled ? (
                  <View style={styles.prefBody}>
                    <Text style={styles.prefLabel}>Alert Frequency</Text>
                    <View style={styles.freqRow}>
                      <Pressable
                        onPress={() => {
                          setDraftFrequency("cooldown");
                          setAlertFeedback(null);
                        }}
                        style={[
                          styles.freqPill,
                          draftFrequency === "cooldown" &&
                            styles.freqPillActive,
                        ]}
                      >
                        <Text
                          style={[
                            styles.freqText,
                            draftFrequency === "cooldown" &&
                              styles.freqTextActive,
                          ]}
                        >
                          Cooldown
                        </Text>
                      </Pressable>

                      <Pressable
                        onPress={() => {
                          setDraftFrequency("daily_digest");
                          setAlertFeedback(null);
                        }}
                        style={[
                          styles.freqPill,
                          draftFrequency === "daily_digest" &&
                            styles.freqPillActive,
                        ]}
                      >
                        <Text
                          style={[
                            styles.freqText,
                            draftFrequency === "daily_digest" &&
                              styles.freqTextActive,
                          ]}
                        >
                          Daily Digest (~9 AM IST)
                        </Text>
                      </Pressable>
                    </View>

                    {draftFrequency === "cooldown" ? (
                      <View style={styles.cooldownWrap}>
                        <Text style={styles.prefLabel}>
                          Cooldown Minutes (15–1440 min)
                        </Text>
                        <View style={styles.cooldownRow}>
                          {COOLDOWN_PRESETS.map((cp) => {
                            const active = parsedCooldown === cp.minutes;
                            return (
                              <Pressable
                                key={cp.minutes}
                                onPress={() => {
                                  setDraftCooldownText(String(cp.minutes));
                                  setAlertFeedback(null);
                                }}
                                style={[
                                  styles.cooldownChip,
                                  active && styles.cooldownChipActive,
                                ]}
                              >
                                <Text
                                  style={[
                                    styles.cooldownText,
                                    active && styles.cooldownTextActive,
                                  ]}
                                >
                                  {cp.label}
                                </Text>
                              </Pressable>
                            );
                          })}
                        </View>
                        <TextInput
                          value={draftCooldownText}
                          onChangeText={(t) => {
                            setDraftCooldownText(t.replace(/\D/g, ""));
                            setAlertFeedback(null);
                          }}
                          keyboardType="number-pad"
                          maxLength={4}
                          placeholder="Custom minutes (15-1440)"
                          placeholderTextColor="#94A3B8"
                          style={styles.cooldownInput}
                        />
                      </View>
                    ) : (
                      <Text style={styles.prefHint}>
                        Daily Digest (~09:00 AM IST) pichle completed IST din ke
                        qualified visits ka summary schedule karta hai.
                      </Text>
                    )}
                  </View>
                ) : (
                  <Text style={styles.prefHint}>
                    Alerts abhi disabled hain. Enable karne par sirf future
                    qualified visits consider honge (purane visits nahi).
                  </Text>
                )}

                {alertFeedback ? (
                  <View
                    style={[
                      styles.feedbackBanner,
                      alertFeedback.type === "error"
                        ? styles.feedbackError
                        : styles.feedbackSuccess,
                    ]}
                  >
                    <Text
                      style={[
                        styles.feedbackText,
                        {
                          color:
                            alertFeedback.type === "error"
                              ? MCONNECT_COLORS.danger
                              : MCONNECT_COLORS.whatsapp,
                        },
                      ]}
                    >
                      {alertFeedback.text}
                    </Text>
                  </View>
                ) : null}

                <Pressable
                  onPress={handleSaveAlertPreferences}
                  disabled={!hasAlertChanges || isSavingAlerts}
                  style={[
                    styles.saveAlertsBtn,
                    (!hasAlertChanges || isSavingAlerts) &&
                      styles.saveAlertsBtnDisabled,
                  ]}
                >
                  {isSavingAlerts ? (
                    <ActivityIndicator
                      size="small"
                      color={MCONNECT_COLORS.white}
                    />
                  ) : (
                    <Text style={styles.saveAlertsText}>
                      {hasAlertChanges
                        ? "Save Alert Preferences"
                        : "Preferences Up to Date"}
                    </Text>
                  )}
                </Pressable>
              </View>

              {/* Recent Qualified Scan History */}
              <View style={styles.sectionCard}>
                <View style={styles.sectionHeaderRow}>
                  <Text style={styles.sectionTitle}>
                    Recent Qualified Visits (
                    {scansPage?.pagination.total ?? scanItems.length})
                  </Text>
                  {isLoadingScans ? (
                    <ActivityIndicator
                      size="small"
                      color={MCONNECT_COLORS.navy}
                    />
                  ) : null}
                </View>

                <View style={styles.sourceFilterRow}>
                  {SOURCE_FILTERS.map((sf) => {
                    const active = sourceFilter === sf.id;
                    return (
                      <Pressable
                        key={sf.id}
                        onPress={() => handleSourceChange(sf.id)}
                        style={[
                          styles.filterChip,
                          active && styles.filterChipActive,
                        ]}
                      >
                        <Text
                          style={[
                            styles.filterChipText,
                            active && styles.filterChipTextActive,
                          ]}
                        >
                          {sf.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                {scanItems.length === 0 ? (
                  <View style={styles.emptyScansBox}>
                    <Ionicons
                      name="qr-code-outline"
                      size={26}
                      color="#94A3B8"
                    />
                    <Text style={styles.emptyScansTitle}>
                      Koi qualified visit nahi mila
                    </Text>
                    <Text style={styles.emptyScansSub}>
                      Is time range mein jab bhi koi aapka Shop Counter QR scan
                      karega, visit history yahan dikhegi.
                    </Text>
                  </View>
                ) : (
                  <View style={styles.scanList}>
                    {scanItems.map((item) => (
                      <View key={item.id} style={styles.scanRow}>
                        <View style={styles.scanDot}>
                          <Ionicons
                            name={
                              item.source === "mobile_app"
                                ? "phone-portrait-outline"
                                : "globe-outline"
                            }
                            size={15}
                            color={MCONNECT_COLORS.navy}
                          />
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.scanTime}>
                            {formatScanTimestamp(item.occurredAt)} IST
                          </Text>
                          <Text style={styles.scanMetaText}>
                            Qualified QR Visit
                          </Text>
                        </View>
                        <View style={styles.sourceBadge}>
                          <Text style={styles.sourceBadgeText}>
                            {formatSourceLabel(item.source)}
                          </Text>
                        </View>
                      </View>
                    ))}

                    {scansPage?.pagination.hasNextPage ? (
                      <Pressable
                        onPress={handleLoadMoreScans}
                        disabled={isLoadingMore}
                        style={styles.loadMoreBtn}
                      >
                        {isLoadingMore ? (
                          <ActivityIndicator
                            size="small"
                            color={MCONNECT_COLORS.navy}
                          />
                        ) : (
                          <Text style={styles.loadMoreText}>Load More</Text>
                        )}
                      </Pressable>
                    ) : null}
                  </View>
                )}
              </View>
            </>
          ) : null}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: MCONNECT_COLORS.surface },
  headerBar: {
    backgroundColor: MCONNECT_COLORS.white,
    borderBottomWidth: 1,
    borderBottomColor: MCONNECT_COLORS.border,
    paddingHorizontal: 14,
    paddingBottom: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: "#F8FAFC",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: MCONNECT_COLORS.border,
  },
  headerTitle: { fontSize: 17, fontWeight: "800", color: MCONNECT_COLORS.text },
  headerSub: { fontSize: 11.5, color: MCONNECT_COLORS.textMuted },
  scanHeaderBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: MCONNECT_COLORS.gold,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 9,
  },
  scanHeaderText: {
    fontSize: 12,
    fontWeight: "800",
    color: MCONNECT_COLORS.navy,
  },
  centerWrap: { flex: 1, padding: 20, justifyContent: "center" },
  emptyCard: {
    backgroundColor: MCONNECT_COLORS.white,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: MCONNECT_COLORS.border,
    padding: 24,
    alignItems: "center",
    gap: 12,
  },
  iconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: MCONNECT_COLORS.gold,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: "900",
    color: MCONNECT_COLORS.text,
    textAlign: "center",
  },
  emptySub: {
    fontSize: 13,
    color: MCONNECT_COLORS.textMuted,
    textAlign: "center",
    lineHeight: 19,
  },
  goldFullBtn: {
    backgroundColor: MCONNECT_COLORS.gold,
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 10,
    marginTop: 4,
  },
  goldBtnText: {
    fontSize: 13,
    fontWeight: "800",
    color: MCONNECT_COLORS.navy,
  },
  scrollContent: { padding: 14, gap: 12, paddingBottom: 32 },
  chipRow: { gap: 8 },
  shopChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    maxWidth: 210,
  },
  shopChipActive: {
    backgroundColor: MCONNECT_COLORS.navy,
    borderColor: MCONNECT_COLORS.navy,
  },
  shopChipIdle: {
    backgroundColor: MCONNECT_COLORS.white,
    borderColor: MCONNECT_COLORS.border,
  },
  shopChipText: { fontSize: 12.5, fontWeight: "700" },
  shopChipTextActive: { color: MCONNECT_COLORS.gold },
  shopChipTextIdle: { color: MCONNECT_COLORS.textSecondary },
  noticeBanner: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    backgroundColor: MCONNECT_COLORS.goldSoft,
    borderWidth: 1,
    borderColor: MCONNECT_COLORS.goldBorder,
    borderRadius: 12,
    padding: 10,
  },
  noticeText: {
    flex: 1,
    fontSize: 11.5,
    color: MCONNECT_COLORS.text,
    lineHeight: 16,
  },
  presetBar: {
    flexDirection: "row",
    backgroundColor: MCONNECT_COLORS.white,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: MCONNECT_COLORS.border,
    padding: 4,
    gap: 5,
  },
  presetBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 9,
    alignItems: "center",
  },
  presetBtnActive: { backgroundColor: MCONNECT_COLORS.gold },
  presetText: {
    fontSize: 12,
    fontWeight: "700",
    color: MCONNECT_COLORS.textMuted,
  },
  presetTextActive: { color: MCONNECT_COLORS.navy, fontWeight: "800" },
  customRangeCard: {
    backgroundColor: MCONNECT_COLORS.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: MCONNECT_COLORS.border,
    padding: 12,
    gap: 8,
  },
  customInputsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  dateInput: {
    flex: 1,
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: MCONNECT_COLORS.border,
    borderRadius: 9,
    paddingHorizontal: 9,
    paddingVertical: 8,
    fontSize: 12,
    color: MCONNECT_COLORS.text,
  },
  applyRangeBtn: {
    backgroundColor: MCONNECT_COLORS.navy,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 9,
  },
  applyRangeText: {
    fontSize: 12,
    fontWeight: "800",
    color: MCONNECT_COLORS.white,
  },
  customErrorText: {
    fontSize: 11.5,
    color: MCONNECT_COLORS.danger,
    fontWeight: "600",
  },
  loadingCard: {
    backgroundColor: MCONNECT_COLORS.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: MCONNECT_COLORS.border,
    padding: 28,
    alignItems: "center",
    gap: 10,
  },
  loadingText: { fontSize: 13, color: MCONNECT_COLORS.textMuted },
  errorCard: {
    backgroundColor: MCONNECT_COLORS.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: MCONNECT_COLORS.dangerBorder,
    padding: 22,
    alignItems: "center",
    gap: 8,
  },
  errorTitle: { fontSize: 15, fontWeight: "800", color: MCONNECT_COLORS.text },
  errorSub: {
    fontSize: 12.5,
    color: MCONNECT_COLORS.textMuted,
    textAlign: "center",
  },
  retryBtn: {
    backgroundColor: MCONNECT_COLORS.navy,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 9,
    marginTop: 4,
  },
  retryText: { fontSize: 12.5, fontWeight: "800", color: MCONNECT_COLORS.white },
  kpiGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  kpiCard: {
    width: "48.4%",
    backgroundColor: MCONNECT_COLORS.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: MCONNECT_COLORS.border,
    padding: 13,
    gap: 4,
  },
  kpiNavy: {
    backgroundColor: MCONNECT_COLORS.navy,
    borderColor: MCONNECT_COLORS.navy,
  },
  kpiLabel: {
    fontSize: 11.5,
    fontWeight: "700",
    color: MCONNECT_COLORS.textMuted,
  },
  kpiLabelDark: {
    fontSize: 11.5,
    fontWeight: "700",
    color: MCONNECT_COLORS.gold,
  },
  kpiValue: { fontSize: 22, fontWeight: "900", color: MCONNECT_COLORS.text },
  kpiValueDark: {
    fontSize: 22,
    fontWeight: "900",
    color: MCONNECT_COLORS.white,
  },
  semanticsNote: {
    fontSize: 11,
    color: MCONNECT_COLORS.textMuted,
    paddingHorizontal: 2,
    lineHeight: 16,
  },
  sectionCard: {
    backgroundColor: MCONNECT_COLORS.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: MCONNECT_COLORS.border,
    padding: 14,
    gap: 12,
  },
  sectionHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  sectionTitle: {
    fontSize: 14.5,
    fontWeight: "800",
    color: MCONNECT_COLORS.text,
  },
  sectionMeta: { fontSize: 11.5, color: MCONNECT_COLORS.textMuted },
  barsWrap: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    gap: 6,
    paddingTop: 6,
  },
  barsScrollRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 10,
    paddingTop: 6,
    paddingHorizontal: 4,
  },
  barCol: { flex: 1, alignItems: "center", gap: 4 },
  barColScroll: { width: 42, alignItems: "center", gap: 4 },
  barCount: { fontSize: 11, fontWeight: "800", color: MCONNECT_COLORS.text },
  barTrack: {
    height: 80,
    justifyContent: "flex-end",
    alignItems: "center",
    width: "100%",
  },
  barFill: { width: 18, borderRadius: 6 },
  barDate: { fontSize: 10, color: MCONNECT_COLORS.textMuted },
  sourceSummaryRow: {
    flexDirection: "row",
    justifyContent: "space-around",
    borderTopWidth: 1,
    borderTopColor: "#F1F5F9",
    paddingTop: 10,
  },
  sourceStat: {
    fontSize: 11.5,
    fontWeight: "700",
    color: MCONNECT_COLORS.textSecondary,
  },
  prefBody: { gap: 10 },
  prefLabel: {
    fontSize: 12,
    fontWeight: "700",
    color: MCONNECT_COLORS.textSecondary,
  },
  freqRow: { flexDirection: "row", gap: 8 },
  freqPill: {
    flex: 1,
    paddingVertical: 9,
    paddingHorizontal: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: MCONNECT_COLORS.border,
    backgroundColor: "#F8FAFC",
    alignItems: "center",
  },
  freqPillActive: {
    backgroundColor: MCONNECT_COLORS.navy,
    borderColor: MCONNECT_COLORS.navy,
  },
  freqText: {
    fontSize: 12,
    fontWeight: "700",
    color: MCONNECT_COLORS.textSecondary,
  },
  freqTextActive: { color: MCONNECT_COLORS.gold },
  cooldownWrap: { gap: 6 },
  cooldownRow: { flexDirection: "row", gap: 6 },
  cooldownChip: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: MCONNECT_COLORS.border,
    backgroundColor: "#F8FAFC",
    alignItems: "center",
  },
  cooldownChipActive: {
    backgroundColor: MCONNECT_COLORS.goldSoft,
    borderColor: MCONNECT_COLORS.goldDark,
  },
  cooldownText: {
    fontSize: 12,
    fontWeight: "700",
    color: MCONNECT_COLORS.textSecondary,
  },
  cooldownTextActive: { color: MCONNECT_COLORS.navy, fontWeight: "800" },
  cooldownInput: {
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: MCONNECT_COLORS.border,
    borderRadius: 9,
    paddingHorizontal: 11,
    paddingVertical: 8,
    fontSize: 12.5,
    color: MCONNECT_COLORS.text,
  },
  prefHint: {
    fontSize: 12,
    color: MCONNECT_COLORS.textMuted,
    lineHeight: 17,
  },
  feedbackBanner: {
    padding: 9,
    borderRadius: 9,
    borderWidth: 1,
  },
  feedbackSuccess: {
    backgroundColor: MCONNECT_COLORS.whatsappBg,
    borderColor: MCONNECT_COLORS.whatsappBorder,
  },
  feedbackError: {
    backgroundColor: MCONNECT_COLORS.dangerBg,
    borderColor: MCONNECT_COLORS.dangerBorder,
  },
  feedbackText: { fontSize: 12, fontWeight: "700" },
  saveAlertsBtn: {
    backgroundColor: MCONNECT_COLORS.navy,
    paddingVertical: 11,
    borderRadius: 10,
    alignItems: "center",
  },
  saveAlertsBtnDisabled: {
    backgroundColor: "#94A3B8",
  },
  saveAlertsText: {
    fontSize: 13,
    fontWeight: "800",
    color: MCONNECT_COLORS.white,
  },
  sourceFilterRow: { flexDirection: "row", gap: 6 },
  filterChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: MCONNECT_COLORS.border,
    backgroundColor: "#F8FAFC",
  },
  filterChipActive: {
    backgroundColor: MCONNECT_COLORS.navy,
    borderColor: MCONNECT_COLORS.navy,
  },
  filterChipText: {
    fontSize: 11.5,
    fontWeight: "700",
    color: MCONNECT_COLORS.textSecondary,
  },
  filterChipTextActive: { color: MCONNECT_COLORS.white },
  emptyScansBox: {
    alignItems: "center",
    paddingVertical: 18,
    gap: 6,
  },
  emptyScansTitle: {
    fontSize: 14,
    fontWeight: "800",
    color: MCONNECT_COLORS.text,
  },
  emptyScansSub: {
    fontSize: 12,
    color: MCONNECT_COLORS.textMuted,
    textAlign: "center",
    lineHeight: 17,
  },
  scanList: { gap: 8 },
  scanRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: "#F8FAFC",
    borderRadius: 11,
    borderWidth: 1,
    borderColor: MCONNECT_COLORS.border,
    padding: 10,
  },
  scanDot: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: MCONNECT_COLORS.goldSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  scanTime: {
    fontSize: 12.5,
    fontWeight: "800",
    color: MCONNECT_COLORS.text,
  },
  scanMetaText: { fontSize: 11, color: MCONNECT_COLORS.textMuted },
  sourceBadge: {
    backgroundColor: MCONNECT_COLORS.white,
    borderWidth: 1,
    borderColor: MCONNECT_COLORS.border,
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  sourceBadgeText: {
    fontSize: 11,
    fontWeight: "700",
    color: MCONNECT_COLORS.navy,
  },
  loadMoreBtn: {
    marginTop: 4,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: MCONNECT_COLORS.border,
    alignItems: "center",
  },
  loadMoreText: {
    fontSize: 12.5,
    fontWeight: "800",
    color: MCONNECT_COLORS.navy,
  },
});

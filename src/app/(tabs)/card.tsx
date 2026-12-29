import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import React, { useEffect, useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import Animated, {
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import CardActions from "@/components/card/CardActions";
import DigitalCardBack from "@/components/card/DigitalCardBack";
import DigitalCardFront from "@/components/card/DigitalCardFront";
import {
  BusinessHoursDetailView,
  CommunityOfferBanner,
} from "@/components/business/BusinessInfoSections";
import MConnectTopBar from "@/components/layout/MConnectTopBar";
import ShareQrModal from "@/components/qr/ShareQrModal";
import { CARD_THEMES, MCONNECT_COLORS } from "@/constants/mconnect";
import { useMConnect } from "@/context/MConnectContext";
import type { CardThemeId, PublicLinkedBusinessSummary } from "@/types/mconnect";
import {
  getEligibleLinkedBusinesses,
  selectLinkedBusinessForCard,
} from "@/utils/cardPrivacy";
import { openMapsLocation, openWebsiteUrl } from "@/utils/linking";

const THEME_LIST = Object.values(CARD_THEMES);

export default function MyCardScreen() {
  const {
    members,
    myBusinesses,
    ownProfile,
    isAuthenticated,
    selectedCardMemberId,
    setSelectedCardMemberId,
    updateOwnCardTheme,
    resubmitOwnProfile,
    openAuthModal,
    openProfileModal,
    openBusinessModal,
  } = useMConnect();

  const [isFlipped, setIsFlipped] = useState(false);
  const [shareQrOpen, setShareQrOpen] = useState(false);
  const [previewTheme, setPreviewTheme] = useState<CardThemeId | null>(null);
  const [previewBusinessId, setPreviewBusinessId] = useState<string | null>(
    null
  );
  const [frontHeight, setFrontHeight] = useState(330);
  const [backHeight, setBackHeight] = useState(330);

  const flipProgress = useSharedValue(0);

  const activeMember = useMemo(() => {
    if (selectedCardMemberId) {
      return (
        members.find((m) => m.id === selectedCardMemberId) ||
        (ownProfile?.id === selectedCardMemberId ? ownProfile : null)
      );
    }
    return ownProfile;
  }, [selectedCardMemberId, members, ownProfile]);

  const isOwnCard =
    !selectedCardMemberId ||
    (Boolean(ownProfile) && selectedCardMemberId === ownProfile?.id);
  const canEdit = Boolean(isOwnCard && ownProfile);
  const activeThemeId: CardThemeId =
    previewTheme || activeMember?.cardTheme || "royal-gold-navy";

  const eligibleBusinesses = useMemo(
    () =>
      isOwnCard && isAuthenticated
        ? getEligibleLinkedBusinesses(myBusinesses)
        : [],
    [isOwnCard, isAuthenticated, myBusinesses]
  );

  const selectedLinkedBusiness = useMemo(
    () =>
      isOwnCard
        ? selectLinkedBusinessForCard(eligibleBusinesses, previewBusinessId)
        : null,
    [isOwnCard, eligibleBusinesses, previewBusinessId]
  );

  // Public member's read-only eligible linked businesses (distinct from owner `Shop`)
  const publicLinkedBusinesses: PublicLinkedBusinessSummary[] = useMemo(() => {
    if (isOwnCard) return [];
    if (activeMember?.visibility?.showBusinessInfo === false) return [];
    return Array.isArray(activeMember?.linkedBusinesses)
      ? activeMember.linkedBusinesses
      : [];
  }, [isOwnCard, activeMember]);

  useEffect(() => {
    setIsFlipped(false);
    setPreviewTheme(null);
    setPreviewBusinessId(null);
    flipProgress.value = 0;
  }, [activeMember?.id, flipProgress]);

  const toggleFlip = (nextFlipped: boolean) => {
    setIsFlipped(nextFlipped);
    flipProgress.value = withTiming(nextFlipped ? 1 : 0, { duration: 480 });
  };

  const frontAnimatedStyle = useAnimatedStyle(() => {
    const rotateY = interpolate(flipProgress.value, [0, 1], [0, 180]);
    return {
      transform: [{ perspective: 1100 }, { rotateY: `${rotateY}deg` }],
    };
  });

  const backAnimatedStyle = useAnimatedStyle(() => {
    const rotateY = interpolate(flipProgress.value, [0, 1], [180, 360]);
    return {
      transform: [{ perspective: 1100 }, { rotateY: `${rotateY}deg` }],
    };
  });

  const handleSelectTheme = (themeId: CardThemeId) => {
    setPreviewTheme(themeId);
    if (canEdit) {
      updateOwnCardTheme(themeId).catch(() => {});
    }
  };

  const handleEditDetails = () => {
    if (ownProfile) {
      openProfileModal(ownProfile);
    }
  };

  const cardContainerHeight = Math.max(frontHeight, backHeight, 320);

  if (!activeMember) {
    return (
      <View style={styles.screen}>
        <MConnectTopBar />
        <View style={styles.emptyWrap}>
          <View style={styles.emptyIconCircle}>
            <Ionicons name="card-outline" size={38} color={MCONNECT_COLORS.navy} />
          </View>
          <Text style={styles.emptyTitle}>
            {isAuthenticated
              ? "Apna Sadasya Card Banayein"
              : "My MConnect Digital Card"}
          </Text>
          <Text style={styles.emptySub}>
            {isAuthenticated
              ? "Abhi aapka Member profile create nahi hua hai. Apni Samaj profile details add karte hi aapka Smart Digital Card ready ho jayega."
              : "Apna smart digital MConnect Card banane ya manage karne ke liye Email OTP se login karein."}
          </Text>
          <Pressable
            onPress={() =>
              isAuthenticated
                ? openProfileModal(null)
                : openAuthModal("Apna Digital Card dekhne ke liye login karein.")
            }
            style={styles.emptyPrimaryBtn}
          >
            <Text style={styles.emptyPrimaryText}>
              {isAuthenticated
                ? "+ Create Sadasya Profile"
                : "Login / Register with Email OTP"}
            </Text>
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <MConnectTopBar />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.headerBlock}>
          {!isOwnCard ? (
            <Pressable
              onPress={() => setSelectedCardMemberId(null)}
              style={styles.backChip}
            >
              <Ionicons
                name="arrow-back"
                size={13}
                color={MCONNECT_COLORS.text}
              />
              <Text style={styles.backChipText}>Back to My Card</Text>
            </Pressable>
          ) : null}

          <Text style={styles.eyebrow}>
            M Connect · Samaj Smart Identity · QR Enabled
          </Text>
          <Text style={styles.title}>MConnect Card</Text>
          <Text style={styles.subtitle}>
            Kahi bhi jakar ek scan se apni details share karein ya samne wale ka
            contact save karein
          </Text>
        </View>

        {isOwnCard && ownProfile?.approvalStatus ? (
          <View
            style={[
              styles.statusPill,
              ownProfile.approvalStatus === "approved"
                ? styles.statusApproved
                : ownProfile.approvalStatus === "rejected"
                ? styles.statusRejected
                : styles.statusPending,
            ]}
          >
            <Text style={styles.statusText}>
              Directory Status: {ownProfile.approvalStatus.toUpperCase()}
              {ownProfile.approvalStatus === "rejected" &&
              ownProfile.rejectionReason
                ? ` — ${ownProfile.rejectionReason}`
                : ""}
            </Text>
            {ownProfile.approvalStatus === "rejected" ? (
              <Pressable
                onPress={() => resubmitOwnProfile().catch(() => {})}
                style={styles.resubmitBtn}
              >
                <Text style={styles.resubmitText}>Resubmit</Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}

        {/* 4 Themes Switcher */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.themeRow}
        >
          {THEME_LIST.map((theme) => {
            const active = activeThemeId === theme.id;
            return (
              <Pressable
                key={theme.id}
                onPress={() => handleSelectTheme(theme.id)}
                style={[
                  styles.themePill,
                  active ? styles.themePillActive : styles.themePillInactive,
                ]}
              >
                <View
                  style={[
                    styles.themeDot,
                    { backgroundColor: theme.bgSecondary },
                  ]}
                />
                <Text
                  style={[
                    styles.themeText,
                    active ? styles.themeTextActive : styles.themeTextInactive,
                  ]}
                >
                  {theme.name}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Local Preview Selector (Multiple Eligible Approved Businesses) */}
        {isOwnCard && eligibleBusinesses.length > 1 ? (
          <View style={styles.bizPreviewBlock}>
            <Text style={styles.bizPreviewLabel}>
              PREVIEW LINKED BUSINESS ({eligibleBusinesses.length})
            </Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.themeRow}
            >
              {eligibleBusinesses.map((biz) => {
                const active = selectedLinkedBusiness?.id === biz.id;
                return (
                  <Pressable
                    key={biz.id}
                    onPress={() => setPreviewBusinessId(biz.id)}
                    style={[
                      styles.themePill,
                      active ? styles.themePillActive : styles.themePillInactive,
                    ]}
                  >
                    <Ionicons
                      name="storefront-outline"
                      size={12}
                      color={active ? MCONNECT_COLORS.gold : "#475569"}
                    />
                    <Text
                      numberOfLines={1}
                      style={[
                        styles.themeText,
                        active ? styles.themeTextActive : styles.themeTextInactive,
                      ]}
                    >
                      {biz.name}
                      {biz.isPrimary ? " ★" : ""}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        ) : null}

        {/* 3D Flip Card Stage */}
        <View style={[styles.flipStage, { height: cardContainerHeight }]}>
          <Animated.View
            pointerEvents={isFlipped ? "none" : "auto"}
            onLayout={(e) => setFrontHeight(e.nativeEvent.layout.height)}
            style={[styles.cardFace, frontAnimatedStyle]}
          >
            <DigitalCardFront
              member={activeMember}
              linkedBusiness={selectedLinkedBusiness}
              themeId={activeThemeId}
              onFlip={() => toggleFlip(true)}
            />
          </Animated.View>

          <Animated.View
            pointerEvents={isFlipped ? "auto" : "none"}
            onLayout={(e) => setBackHeight(e.nativeEvent.layout.height)}
            style={[styles.cardFace, backAnimatedStyle]}
          >
            <DigitalCardBack
              member={activeMember}
              linkedBusiness={selectedLinkedBusiness}
              themeId={activeThemeId}
              onFlip={() => toggleFlip(false)}
            />
          </Animated.View>
        </View>

        <CardActions
          member={activeMember}
          linkedBusiness={selectedLinkedBusiness}
          canEdit={canEdit}
          onOpenShareQr={() => setShareQrOpen(true)}
          onEditDetails={handleEditDetails}
          onRegisterBusiness={
            isOwnCard && isAuthenticated && eligibleBusinesses.length === 0
              ? () => openBusinessModal(null)
              : undefined
          }
          onOpenScanner={() => router.push("/(tabs)/scanner")}
        />

        {publicLinkedBusinesses.length > 0 ? (
          <View style={{ gap: 10 }}>
            <Text style={styles.bizPreviewLabel}>
              REGISTERED BUSINESSES ({publicLinkedBusinesses.length})
            </Text>
            {publicLinkedBusinesses.map((biz) => (
              <View
                key={biz.id}
                style={{
                  backgroundColor: MCONNECT_COLORS.white,
                  borderWidth: 1,
                  borderColor: MCONNECT_COLORS.border,
                  borderRadius: 14,
                  padding: 12,
                  gap: 8,
                }}
              >
                <View
                  style={{
                    flexDirection: "row",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: 8,
                  }}
                >
                  <View style={{ flex: 1 }}>
                    <Text
                      style={{
                        fontSize: 15,
                        fontWeight: "800",
                        color: MCONNECT_COLORS.text,
                      }}
                    >
                      {biz.name}
                      {biz.isPrimary ? " ★" : ""}
                    </Text>
                    <Text
                      style={{
                        fontSize: 12,
                        color: MCONNECT_COLORS.textMuted,
                      }}
                    >
                      {[biz.designation, biz.category, biz.kshetra]
                        .filter(Boolean)
                        .join(" · ")}
                    </Text>
                  </View>
                </View>
                <CommunityOfferBanner offer={biz.communityOffer} />
                <BusinessHoursDetailView hours={biz.businessHours} />
                {biz.mapUrl || biz.website ? (
                  <View style={{ flexDirection: "row", gap: 10 }}>
                    {biz.mapUrl ? (
                      <Pressable
                        onPress={() => openMapsLocation(biz.mapUrl!, biz.name)}
                        style={{
                          flexDirection: "row",
                          alignItems: "center",
                          gap: 4,
                        }}
                      >
                        <Ionicons
                          name="location-outline"
                          size={14}
                          color="#1D4ED8"
                        />
                        <Text
                          style={{
                            fontSize: 12,
                            fontWeight: "700",
                            color: "#1D4ED8",
                          }}
                        >
                          Open Map
                        </Text>
                      </Pressable>
                    ) : null}
                    {biz.website ? (
                      <Pressable
                        onPress={() => openWebsiteUrl(biz.website)}
                        style={{
                          flexDirection: "row",
                          alignItems: "center",
                          gap: 4,
                        }}
                      >
                        <Ionicons
                          name="globe-outline"
                          size={14}
                          color="#1D4ED8"
                        />
                        <Text
                          style={{
                            fontSize: 12,
                            fontWeight: "700",
                            color: "#1D4ED8",
                          }}
                        >
                          Website
                        </Text>
                      </Pressable>
                    ) : null}
                  </View>
                ) : null}
              </View>
            ))}
          </View>
        ) : null}
      </ScrollView>

      {shareQrOpen ? (
        <ShareQrModal
          visible={shareQrOpen}
          member={activeMember}
          linkedBusiness={selectedLinkedBusiness}
          onClose={() => setShareQrOpen(false)}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: MCONNECT_COLORS.surface },
  scrollContent: { padding: 14, gap: 14, paddingBottom: 32 },
  emptyWrap: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 28,
    gap: 12,
  },
  emptyIconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: MCONNECT_COLORS.gold,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyTitle: {
    fontSize: 19,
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
  emptyPrimaryBtn: {
    backgroundColor: MCONNECT_COLORS.navy,
    paddingHorizontal: 18,
    paddingVertical: 13,
    borderRadius: 12,
    marginTop: 6,
  },
  emptyPrimaryText: {
    fontSize: 13.5,
    fontWeight: "800",
    color: MCONNECT_COLORS.white,
  },
  headerBlock: { gap: 4 },
  backChip: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: MCONNECT_COLORS.white,
    borderWidth: 1,
    borderColor: MCONNECT_COLORS.border,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    marginBottom: 4,
  },
  backChipText: { fontSize: 12, fontWeight: "700", color: MCONNECT_COLORS.text },
  eyebrow: {
    fontSize: 10.5,
    fontWeight: "800",
    color: MCONNECT_COLORS.goldDark,
    letterSpacing: 0.5,
    textTransform: "uppercase",
  },
  title: { fontSize: 22, fontWeight: "900", color: MCONNECT_COLORS.text },
  subtitle: { fontSize: 12.5, color: MCONNECT_COLORS.textMuted, lineHeight: 18 },
  statusPill: {
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  statusApproved: {
    backgroundColor: MCONNECT_COLORS.whatsappBg,
    borderWidth: 1,
    borderColor: MCONNECT_COLORS.whatsappBorder,
  },
  statusPending: {
    backgroundColor: "#FFFBEB",
    borderWidth: 1,
    borderColor: MCONNECT_COLORS.goldBorder,
  },
  statusRejected: {
    backgroundColor: MCONNECT_COLORS.dangerBg,
    borderWidth: 1,
    borderColor: MCONNECT_COLORS.dangerBorder,
  },
  statusText: {
    flex: 1,
    fontSize: 12,
    fontWeight: "700",
    color: MCONNECT_COLORS.text,
  },
  resubmitBtn: {
    backgroundColor: MCONNECT_COLORS.navy,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  resubmitText: {
    fontSize: 11,
    fontWeight: "800",
    color: MCONNECT_COLORS.white,
  },
  themeRow: { gap: 8, paddingVertical: 2 },
  themePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  themePillActive: {
    backgroundColor: MCONNECT_COLORS.navy,
    borderColor: MCONNECT_COLORS.navy,
  },
  themePillInactive: {
    backgroundColor: MCONNECT_COLORS.white,
    borderColor: MCONNECT_COLORS.border,
  },
  themeDot: { width: 12, height: 12, borderRadius: 6 },
  themeText: { fontSize: 12, fontWeight: "700" },
  themeTextActive: { color: MCONNECT_COLORS.gold },
  themeTextInactive: { color: "#334155" },
  bizPreviewBlock: { gap: 4 },
  bizPreviewLabel: {
    fontSize: 10.5,
    fontWeight: "800",
    color: MCONNECT_COLORS.goldDark,
    letterSpacing: 0.5,
  },
  flipStage: { position: "relative", width: "100%" },
  cardFace: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    backfaceVisibility: "hidden",
  },
});

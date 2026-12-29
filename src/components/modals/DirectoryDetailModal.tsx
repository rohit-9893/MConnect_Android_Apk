import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import React, { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import RemoteImageAvatar from "@/components/common/RemoteImageAvatar";
import { MCONNECT_COLORS } from "@/constants/mconnect";
import { useMConnect } from "@/context/MConnectContext";
import { businessesApi } from "@/services/api";
import type {
  BusinessHours,
  LinkedBusinessSummary,
  Member,
  Shop,
} from "@/types/mconnect";
import {
  formatIndianMobileDisplay,
  isMemberMobileVisible,
  resolveCardBusinessDisplay,
} from "@/utils/cardPrivacy";
import {
  callPhoneNumber,
  openMapsLocation,
  openWebsiteUrl,
  openWhatsAppChat,
} from "@/utils/linking";
import { saveOrShareVcf } from "@/utils/vcf";

function getInitials(name = ""): string {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "MC";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function getTodayDayKeyIst(): keyof BusinessHours["days"] {
  try {
    const day = new Intl.DateTimeFormat("en-US", {
      timeZone: "Asia/Kolkata",
      weekday: "long",
    })
      .format(new Date())
      .toLowerCase();
    const valid = [
      "monday",
      "tuesday",
      "wednesday",
      "thursday",
      "friday",
      "saturday",
      "sunday",
    ];
    if (valid.includes(day)) {
      return day as keyof BusinessHours["days"];
    }
  } catch {
    // Fallback to local weekday below
  }
  const idx = new Date().getDay();
  const keys: Array<keyof BusinessHours["days"]> = [
    "sunday",
    "monday",
    "tuesday",
    "wednesday",
    "thursday",
    "friday",
    "saturday",
  ];
  return keys[idx] || "monday";
}

function formatTodayHoursLabel(hours?: BusinessHours | null): string | null {
  if (!hours?.days) return null;
  const todayKey = getTodayDayKeyIst();
  const entry = hours.days[todayKey];
  if (!entry) return null;
  if (entry.isClosed) return "Today: Closed";
  if (entry.openTime && entry.closeTime) {
    return `Today: ${entry.openTime} – ${entry.closeTime}`;
  }
  return null;
}

function summaryToFallbackShop(
  summary: LinkedBusinessSummary,
  member: Member
): Shop {
  return {
    id: summary.id,
    name: summary.name,
    designation: summary.designation,
    category: summary.category,
    kshetra: summary.kshetra,
    description: "",
    address: "",
    mapUrl: summary.mapUrl,
    website: summary.website,
    logoUrl: summary.logoUrl,
    products: [],
    mobile: "",
    whatsappNumber: "",
    ownerName: member.name,
    isPrimary: summary.isPrimary,
    businessHours: summary.businessHours ?? null,
    communityOffer: summary.communityOffer ?? null,
  };
}

interface ShopDetailBlockProps {
  shop: Shop;
  isLoadingContact?: boolean;
  canManage?: boolean;
  onEdit?: (shop: Shop) => void;
}

function ShopDetailBlock({
  shop,
  isLoadingContact = false,
  canManage = false,
  onEdit,
}: ShopDetailBlockProps) {
  const products = Array.isArray(shop.products) ? shop.products : [];
  const callNumber = shop.mobile;
  const waNumber = shop.whatsappNumber || shop.mobile;
  const todayHours = formatTodayHoursLabel(shop.businessHours);
  const offer = shop.communityOffer?.enabled ? shop.communityOffer : null;

  return (
    <View style={styles.bizCard}>
      <View style={styles.bizHeader}>
        <RemoteImageAvatar
          uri={shop.logoUrl}
          containerStyle={styles.bizLogoBox}
          fallback={
            <Ionicons
              name="storefront"
              size={18}
              color={MCONNECT_COLORS.gold}
            />
          }
        />
        <View style={{ flex: 1 }}>
          <View style={styles.bizTitleRow}>
            <Text numberOfLines={2} style={styles.bizName}>
              {shop.name}
            </Text>
            {shop.isPrimary ? (
              <View style={styles.primaryTag}>
                <Text style={styles.primaryTagText}>PRIMARY</Text>
              </View>
            ) : null}
          </View>
          <Text style={styles.bizMeta}>
            {[shop.category, shop.designation].filter(Boolean).join(" · ")}
          </Text>
        </View>
        {shop.kshetra ? (
          <View style={styles.kshetraDarkPill}>
            <Text style={styles.kshetraDarkText}>
              {shop.kshetra.toUpperCase()}
            </Text>
          </View>
        ) : null}
      </View>

      <View style={styles.bizBody}>
        {shop.description ? (
          <Text style={styles.bizDescription}>{shop.description}</Text>
        ) : null}

        {offer ? (
          <View style={styles.offerBox}>
            <View style={styles.offerTop}>
              <Ionicons
                name="pricetag"
                size={14}
                color={MCONNECT_COLORS.goldDark}
              />
              <Text style={styles.offerTitle}>
                {offer.title || "Samaj Offer"}
                {offer.discountPercent ? ` · ${offer.discountPercent}% OFF` : ""}
              </Text>
              {offer.couponCode ? (
                <View style={styles.couponBadge}>
                  <Text style={styles.couponText}>{offer.couponCode}</Text>
                </View>
              ) : null}
            </View>
            {offer.description ? (
              <Text style={styles.offerDesc}>{offer.description}</Text>
            ) : null}
          </View>
        ) : null}

        {todayHours ? (
          <View style={styles.detailLine}>
            <Ionicons name="time-outline" size={14} color="#475569" />
            <Text style={styles.detailText}>{todayHours}</Text>
          </View>
        ) : null}

        {shop.address || shop.mapUrl ? (
          <View style={styles.detailActionLine}>
            <View style={styles.detailLineLeft}>
              <Ionicons name="location-outline" size={14} color="#475569" />
              <Text style={styles.detailText}>
                {shop.address || `${shop.kshetra || "Indore"}, Indore`}
              </Text>
            </View>
            <Pressable
              onPress={() =>
                openMapsLocation(
                  shop.mapUrl,
                  shop.address || `${shop.name}, ${shop.kshetra}, Indore`
                )
              }
              style={styles.inlineLinkBtn}
            >
              <Text style={styles.inlineLinkText}>Maps</Text>
              <Ionicons name="open-outline" size={12} color="#1D4ED8" />
            </Pressable>
          </View>
        ) : null}

        {shop.website ? (
          <Pressable
            onPress={() => openWebsiteUrl(shop.website)}
            style={styles.detailLine}
          >
            <Ionicons name="globe-outline" size={14} color="#1D4ED8" />
            <Text numberOfLines={1} style={styles.websiteLink}>
              {shop.website}
            </Text>
          </Pressable>
        ) : null}

        {products.length > 0 ? (
          <View style={styles.productsSection}>
            <Text style={styles.miniHeading}>PRODUCTS &amp; SERVICES</Text>
            <View style={styles.chipsWrap}>
              {products.map((item) => (
                <View key={item} style={styles.productChip}>
                  <Text style={styles.productChipText}>{item}</Text>
                </View>
              ))}
            </View>
          </View>
        ) : null}

        {isLoadingContact && !callNumber && !waNumber ? (
          <View style={styles.loadingRow}>
            <ActivityIndicator size="small" color={MCONNECT_COLORS.navy} />
            <Text style={styles.loadingText}>
              Shop contact aur products load ho rahe hain...
            </Text>
          </View>
        ) : callNumber || waNumber ? (
          <View style={styles.contactActionsRow}>
            {callNumber ? (
              <Pressable
                onPress={() => callPhoneNumber(callNumber)}
                style={[styles.contactBtn, styles.callShopBtn]}
              >
                <Ionicons
                  name="call"
                  size={15}
                  color={MCONNECT_COLORS.white}
                />
                <Text numberOfLines={1} style={styles.callShopText}>
                  Call {formatIndianMobileDisplay(callNumber)}
                </Text>
              </Pressable>
            ) : null}

            {waNumber ? (
              <Pressable
                onPress={() =>
                  openWhatsAppChat(
                    waNumber,
                    `Jai Mahesh! MConnect Directory par aapki shop "${shop.name}" dekhi. Mujhe kuch saman / product ke baare mein jaankari chahiye.`
                  )
                }
                style={[styles.contactBtn, styles.waOrderBtn]}
              >
                <Ionicons
                  name="logo-whatsapp"
                  size={16}
                  color={MCONNECT_COLORS.white}
                />
                <Text style={styles.waOrderText}>WhatsApp Order</Text>
              </Pressable>
            ) : null}
          </View>
        ) : (
          <View style={styles.privateNote}>
            <Ionicons
              name="lock-closed-outline"
              size={13}
              color={MCONNECT_COLORS.textMuted}
            />
            <Text style={styles.privateNoteText}>
              Shop phone / WhatsApp owner ne private rakha hai
            </Text>
          </View>
        )}

        {canManage && onEdit ? (
          <Pressable onPress={() => onEdit(shop)} style={styles.editShopBtn}>
            <Ionicons name="create-outline" size={14} color="#334155" />
            <Text style={styles.editShopText}>Edit Business Details</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

export default function DirectoryDetailModal() {
  const {
    detailTarget,
    closeDirectoryDetail,
    shops,
    setSelectedCardMemberId,
    isBusinessOwnedByUser,
    openBusinessModal,
  } = useMConnect();

  const [fetchedBusinesses, setFetchedBusinesses] = useState<
    Record<string, Shop>
  >({});
  const [loadingIds, setLoadingIds] = useState<Record<string, boolean>>({});

  const visible = Boolean(detailTarget);
  const member = detailTarget?.type === "member" ? detailTarget.member : null;
  const directShop = detailTarget?.type === "shop" ? detailTarget.shop : null;

  const targetBusinessIds = useMemo(() => {
    if (directShop?.id) return [directShop.id];
    if (member?.linkedBusinesses?.length) {
      return member.linkedBusinesses.map((b) => b.id).filter(Boolean);
    }
    return [];
  }, [directShop?.id, member?.linkedBusinesses]);

  useEffect(() => {
    if (!visible || targetBusinessIds.length === 0) {
      setFetchedBusinesses({});
      setLoadingIds({});
      return;
    }

    let cancelled = false;
    const nextLoading: Record<string, boolean> = {};
    targetBusinessIds.forEach((id) => {
      nextLoading[id] = true;
    });
    setLoadingIds(nextLoading);

    Promise.all(
      targetBusinessIds.map(async (id) => {
        try {
          const fresh = await businessesApi.getPublicById(id);
          return [id, fresh] as const;
        } catch {
          return null;
        }
      })
    ).then((results) => {
      if (cancelled) return;
      const resolvedMap: Record<string, Shop> = {};
      for (const entry of results) {
        if (entry) {
          resolvedMap[entry[0]] = entry[1];
        }
      }
      setFetchedBusinesses(resolvedMap);
      setLoadingIds({});
    });

    return () => {
      cancelled = true;
    };
  }, [visible, targetBusinessIds]);

  if (!detailTarget) return null;

  const handleOpenMemberCard = () => {
    if (!member) return;
    closeDirectoryDetail();
    setSelectedCardMemberId(member.id);
    router.push("/(tabs)/card");
  };

  const handleEditShopFromDetail = (shopToEdit: Shop) => {
    closeDirectoryDetail();
    openBusinessModal(shopToEdit);
  };

  const resolvedLinkedShops: Array<{ shop: Shop; loading: boolean }> =
    member?.linkedBusinesses?.map((summary) => {
      const fresh = fetchedBusinesses[summary.id];
      const cached = shops.find((s) => s.id === summary.id);
      return {
        shop: fresh || cached || summaryToFallbackShop(summary, member),
        loading: Boolean(loadingIds[summary.id]) && !fresh && !cached,
      };
    }) || [];

  const legacyDisplay = member
    ? resolveCardBusinessDisplay(member, null)
    : null;
  const hasPersonalMobile = member ? isMemberMobileVisible(member) : false;
  const personalMobileText = member
    ? formatIndianMobileDisplay(member.mobile)
    : "";

  const activeShopDetail = directShop
    ? fetchedBusinesses[directShop.id] || directShop
    : null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={closeDirectoryDetail}
    >
      <View style={styles.overlay}>
        <Pressable style={styles.backdrop} onPress={closeDirectoryDetail} />

        <View style={styles.sheet}>
          <View style={styles.handle} />

          {/* Modal Header */}
          <View style={styles.modalHeader}>
            <View style={{ flex: 1 }}>
              <Text style={styles.modalEyebrow}>
                {member
                  ? "SADASYA PROFILE & LINKED SHOPS"
                  : "VYAPAR & SHOP DETAILS"}
              </Text>
              <Text numberOfLines={1} style={styles.modalTitle}>
                {member ? member.name : directShop?.name}
              </Text>
            </View>
            <Pressable
              onPress={closeDirectoryDetail}
              hitSlop={10}
              style={styles.closeBtn}
            >
              <Ionicons name="close" size={20} color={MCONNECT_COLORS.text} />
            </Pressable>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.scrollBody}
          >
            {member ? (
              <>
                {/* Member Identity Card */}
                <View style={styles.memberHeroCard}>
                  <View style={styles.memberHeroTop}>
                    <RemoteImageAvatar
                      uri={
                        member.visibility?.showProfilePhoto !== false
                          ? member.profilePhoto
                          : ""
                      }
                      containerStyle={styles.memberAvatar}
                      fallback={
                        <Text style={styles.memberAvatarText}>
                          {getInitials(member.name)}
                        </Text>
                      }
                    />
                    <View style={{ flex: 1 }}>
                      <View style={styles.memberNameRow}>
                        <Text style={styles.memberHeroName}>{member.name}</Text>
                        {member.verified ? (
                          <Ionicons
                            name="checkmark-circle"
                            size={16}
                            color="#34D399"
                          />
                        ) : null}
                      </View>
                      <Text style={styles.memberHeroMeta}>
                        {member.gotra ? `Gotra: ${member.gotra}` : "Maheshwari"}
                        {member.kshetra ? ` · ${member.kshetra}` : ""}
                      </Text>
                      {member.abmmId ? (
                        <Text style={styles.memberAbmm}>
                          ABMM ID: {member.abmmId}
                        </Text>
                      ) : null}
                    </View>
                  </View>

                  {/* Personal Contact Actions */}
                  {hasPersonalMobile ? (
                    <View style={styles.contactActionsRow}>
                      <Pressable
                        onPress={() => callPhoneNumber(member.mobile)}
                        style={[styles.contactBtn, styles.callPersonalBtn]}
                      >
                        <Ionicons
                          name="call-outline"
                          size={15}
                          color={MCONNECT_COLORS.navy}
                        />
                        <Text style={styles.callPersonalText}>
                          Call {personalMobileText}
                        </Text>
                      </Pressable>
                      <Pressable
                        onPress={() =>
                          openWhatsAppChat(
                            member.mobile,
                            `Jai Mahesh ${member.name} ji! Connecting with you via MConnect Indore Directory.`
                          )
                        }
                        style={[styles.contactBtn, styles.waOrderBtn]}
                      >
                        <Ionicons
                          name="logo-whatsapp"
                          size={16}
                          color={MCONNECT_COLORS.white}
                        />
                        <Text style={styles.waOrderText}>WhatsApp</Text>
                      </Pressable>
                    </View>
                  ) : (
                    <View style={styles.memberPrivatePill}>
                      <Ionicons
                        name="lock-closed-outline"
                        size={13}
                        color="#CBD5E1"
                      />
                      <Text style={styles.memberPrivateText}>
                        {resolvedLinkedShops.length > 0
                          ? "Personal mobile private — neeche Shop Contact se Call/WhatsApp karein"
                          : "Personal mobile private hai"}
                      </Text>
                    </View>
                  )}

                  {/* Quick Card & Save Buttons */}
                  <View style={styles.heroQuickRow}>
                    <Pressable
                      onPress={handleOpenMemberCard}
                      style={styles.heroGoldBtn}
                    >
                      <Ionicons
                        name="qr-code-outline"
                        size={15}
                        color={MCONNECT_COLORS.navy}
                      />
                      <Text style={styles.heroGoldText}>MConnect Card</Text>
                    </Pressable>
                    <Pressable
                      onPress={() => saveOrShareVcf(member)}
                      style={styles.heroOutlineBtn}
                    >
                      <Ionicons
                        name="download-outline"
                        size={15}
                        color={MCONNECT_COLORS.white}
                      />
                      <Text style={styles.heroOutlineText}>Save Contact</Text>
                    </Pressable>
                  </View>
                </View>

                {/* Linked Registered Businesses (Order / Inquiry Section) */}
                <View style={styles.sectionBlock}>
                  <Text style={styles.sectionHeading}>
                    LINKED APPROVED BUSINESSES ({resolvedLinkedShops.length})
                  </Text>

                  {resolvedLinkedShops.length > 0 ? (
                    resolvedLinkedShops.map(({ shop, loading }) => (
                      <ShopDetailBlock
                        key={shop.id}
                        shop={shop}
                        isLoadingContact={loading}
                        canManage={isBusinessOwnedByUser(shop)}
                        onEdit={handleEditShopFromDetail}
                      />
                    ))
                  ) : (
                    <View style={styles.emptyBizBox}>
                      <Ionicons
                        name="storefront-outline"
                        size={22}
                        color="#94A3B8"
                      />
                      <Text style={styles.emptyBizText}>
                        Is member ke saath abhi koi approved shop linked nahi
                        hai.
                      </Text>
                    </View>
                  )}
                </View>

                {/* Legacy Profile Business Note (Strictly omits homeAddress/homeMapUrl) */}
                {legacyDisplay?.sourceKind === "legacy" ? (
                  <View style={styles.sectionBlock}>
                    <Text style={styles.sectionHeading}>
                      PROFILE BUSINESS NOTE (LEGACY)
                    </Text>
                    <View style={styles.legacyCard}>
                      {legacyDisplay.businessName ? (
                        <Text style={styles.legacyTitle}>
                          {legacyDisplay.businessName}
                        </Text>
                      ) : null}
                      {legacyDisplay.designation || legacyDisplay.category ? (
                        <Text style={styles.legacyMeta}>
                          {[legacyDisplay.designation, legacyDisplay.category]
                            .filter(Boolean)
                            .join(" · ")}
                        </Text>
                      ) : null}
                      {legacyDisplay.businessAddress ? (
                        <View style={styles.detailLine}>
                          <Ionicons
                            name="location-outline"
                            size={14}
                            color="#475569"
                          />
                          <Text style={styles.detailText}>
                            {legacyDisplay.businessAddress}
                          </Text>
                        </View>
                      ) : null}
                      {legacyDisplay.website ? (
                        <Pressable
                          onPress={() => openWebsiteUrl(legacyDisplay.website)}
                          style={styles.detailLine}
                        >
                          <Ionicons
                            name="globe-outline"
                            size={14}
                            color="#1D4ED8"
                          />
                          <Text numberOfLines={1} style={styles.websiteLink}>
                            {legacyDisplay.website}
                          </Text>
                        </Pressable>
                      ) : null}
                      {legacyDisplay.products.length > 0 ? (
                        <View style={styles.chipsWrap}>
                          {legacyDisplay.products.map((item) => (
                            <View key={item} style={styles.productChip}>
                              <Text style={styles.productChipText}>{item}</Text>
                            </View>
                          ))}
                        </View>
                      ) : null}
                    </View>
                  </View>
                ) : null}
              </>
            ) : activeShopDetail ? (
              <>
                <ShopDetailBlock
                  shop={activeShopDetail}
                  isLoadingContact={Boolean(loadingIds[activeShopDetail.id])}
                  canManage={isBusinessOwnedByUser(activeShopDetail)}
                  onEdit={handleEditShopFromDetail}
                />

                {activeShopDetail.ownerName ? (
                  <View style={styles.ownerInfoBox}>
                    <Ionicons
                      name="person-circle-outline"
                      size={18}
                      color={MCONNECT_COLORS.navy}
                    />
                    <Text style={styles.ownerInfoText}>
                      Owner: {activeShopDetail.ownerName}
                      {activeShopDetail.ownerGotra
                        ? ` (${activeShopDetail.ownerGotra})`
                        : ""}
                      {activeShopDetail.ownerKshetra
                        ? ` · ${activeShopDetail.ownerKshetra}`
                        : ""}
                    </Text>
                  </View>
                ) : null}
              </>
            ) : null}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: "flex-end",
  },
  backdrop: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: "rgba(2, 6, 23, 0.6)",
  },
  sheet: {
    backgroundColor: MCONNECT_COLORS.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: "90%",
    paddingTop: 10,
  },
  handle: {
    alignSelf: "center",
    width: 44,
    height: 4,
    borderRadius: 2,
    backgroundColor: "#CBD5E1",
    marginBottom: 8,
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 18,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: MCONNECT_COLORS.border,
  },
  modalEyebrow: {
    fontSize: 10,
    fontWeight: "800",
    color: MCONNECT_COLORS.goldDark,
    letterSpacing: 0.7,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "900",
    color: MCONNECT_COLORS.text,
    marginTop: 1,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: MCONNECT_COLORS.white,
    borderWidth: 1,
    borderColor: MCONNECT_COLORS.border,
    alignItems: "center",
    justifyContent: "center",
  },
  scrollBody: {
    padding: 16,
    gap: 16,
    paddingBottom: 34,
  },
  memberHeroCard: {
    backgroundColor: MCONNECT_COLORS.navy,
    borderRadius: 18,
    padding: 16,
    gap: 12,
  },
  memberHeroTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  memberAvatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: MCONNECT_COLORS.gold,
    alignItems: "center",
    justifyContent: "center",
  },
  memberAvatarText: {
    fontSize: 17,
    fontWeight: "900",
    color: MCONNECT_COLORS.navy,
  },
  memberNameRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  memberHeroName: {
    fontSize: 17,
    fontWeight: "900",
    color: MCONNECT_COLORS.white,
    flexShrink: 1,
  },
  memberHeroMeta: {
    fontSize: 12.5,
    color: "#CBD5E1",
    marginTop: 2,
  },
  memberAbmm: {
    fontSize: 11.5,
    fontWeight: "700",
    color: MCONNECT_COLORS.gold,
    marginTop: 2,
  },
  memberPrivatePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    backgroundColor: "rgba(255,255,255,0.09)",
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  memberPrivateText: {
    flex: 1,
    fontSize: 11.5,
    color: "#E2E8F0",
    lineHeight: 16,
  },
  heroQuickRow: {
    flexDirection: "row",
    gap: 8,
  },
  heroGoldBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: MCONNECT_COLORS.gold,
    borderRadius: 11,
    paddingVertical: 10,
  },
  heroGoldText: {
    fontSize: 12.5,
    fontWeight: "800",
    color: MCONNECT_COLORS.navy,
  },
  heroOutlineBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: "rgba(255,255,255,0.12)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.24)",
    borderRadius: 11,
    paddingVertical: 10,
  },
  heroOutlineText: {
    fontSize: 12.5,
    fontWeight: "700",
    color: MCONNECT_COLORS.white,
  },
  sectionBlock: {
    gap: 10,
  },
  sectionHeading: {
    fontSize: 11,
    fontWeight: "800",
    color: MCONNECT_COLORS.goldDark,
    letterSpacing: 0.7,
  },
  bizCard: {
    backgroundColor: MCONNECT_COLORS.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: MCONNECT_COLORS.border,
    overflow: "hidden",
  },
  bizHeader: {
    backgroundColor: "#FFFBEB",
    borderBottomWidth: 1,
    borderBottomColor: "#F1F5F9",
    padding: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  bizLogoBox: {
    width: 40,
    height: 40,
    borderRadius: 11,
    backgroundColor: MCONNECT_COLORS.navy,
    alignItems: "center",
    justifyContent: "center",
  },
  bizTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  bizName: {
    fontSize: 15.5,
    fontWeight: "800",
    color: MCONNECT_COLORS.text,
    flexShrink: 1,
  },
  primaryTag: {
    backgroundColor: MCONNECT_COLORS.gold,
    borderRadius: 5,
    paddingHorizontal: 5,
    paddingVertical: 1.5,
  },
  primaryTagText: {
    fontSize: 9,
    fontWeight: "900",
    color: MCONNECT_COLORS.navy,
  },
  bizMeta: {
    fontSize: 12,
    color: MCONNECT_COLORS.textMuted,
    marginTop: 2,
  },
  kshetraDarkPill: {
    backgroundColor: MCONNECT_COLORS.navy,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  kshetraDarkText: {
    fontSize: 9.5,
    fontWeight: "800",
    color: MCONNECT_COLORS.gold,
  },
  bizBody: {
    padding: 14,
    gap: 10,
  },
  bizDescription: {
    fontSize: 13,
    color: MCONNECT_COLORS.textSecondary,
    lineHeight: 19,
  },
  offerBox: {
    backgroundColor: "#FFFBEB",
    borderWidth: 1,
    borderColor: MCONNECT_COLORS.goldBorder,
    borderRadius: 12,
    padding: 10,
    gap: 4,
  },
  offerTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  offerTitle: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: "800",
    color: MCONNECT_COLORS.navy,
  },
  couponBadge: {
    backgroundColor: MCONNECT_COLORS.navy,
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  couponText: {
    fontSize: 10.5,
    fontWeight: "800",
    color: MCONNECT_COLORS.gold,
  },
  offerDesc: {
    fontSize: 12,
    color: "#78350F",
  },
  detailLine: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },
  detailActionLine: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 8,
  },
  detailLineLeft: {
    flex: 1,
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 7,
  },
  detailText: {
    flex: 1,
    fontSize: 12.5,
    color: MCONNECT_COLORS.textSecondary,
    lineHeight: 18,
  },
  inlineLinkBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  inlineLinkText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#1D4ED8",
  },
  websiteLink: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: "600",
    color: "#1D4ED8",
    textDecorationLine: "underline",
  },
  productsSection: {
    gap: 6,
  },
  miniHeading: {
    fontSize: 10,
    fontWeight: "800",
    color: MCONNECT_COLORS.textMuted,
    letterSpacing: 0.6,
  },
  chipsWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  productChip: {
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: MCONNECT_COLORS.border,
    borderRadius: 7,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  productChipText: {
    fontSize: 11.5,
    fontWeight: "600",
    color: "#334155",
  },
  loadingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 4,
  },
  loadingText: {
    fontSize: 12,
    color: MCONNECT_COLORS.textMuted,
  },
  contactActionsRow: {
    flexDirection: "row",
    gap: 8,
    marginTop: 2,
  },
  contactBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    borderRadius: 11,
    paddingVertical: 11,
    paddingHorizontal: 10,
  },
  callPersonalBtn: {
    backgroundColor: MCONNECT_COLORS.white,
  },
  callPersonalText: {
    fontSize: 12.5,
    fontWeight: "800",
    color: MCONNECT_COLORS.navy,
  },
  callShopBtn: {
    backgroundColor: MCONNECT_COLORS.navy,
  },
  callShopText: {
    fontSize: 12.5,
    fontWeight: "800",
    color: MCONNECT_COLORS.white,
    flexShrink: 1,
  },
  waOrderBtn: {
    backgroundColor: MCONNECT_COLORS.whatsapp,
  },
  waOrderText: {
    fontSize: 12.5,
    fontWeight: "800",
    color: MCONNECT_COLORS.white,
  },
  privateNote: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: MCONNECT_COLORS.border,
    borderRadius: 9,
    paddingVertical: 8,
    paddingHorizontal: 10,
  },
  privateNoteText: {
    fontSize: 11.5,
    fontWeight: "600",
    color: MCONNECT_COLORS.textMuted,
  },
  editShopBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    borderWidth: 1,
    borderColor: MCONNECT_COLORS.border,
    borderRadius: 10,
    paddingVertical: 9,
    backgroundColor: "#F8FAFC",
  },
  editShopText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#334155",
  },
  emptyBizBox: {
    backgroundColor: MCONNECT_COLORS.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: MCONNECT_COLORS.border,
    padding: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  emptyBizText: {
    flex: 1,
    fontSize: 12.5,
    color: MCONNECT_COLORS.textMuted,
    lineHeight: 18,
  },
  legacyCard: {
    backgroundColor: MCONNECT_COLORS.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: MCONNECT_COLORS.border,
    padding: 14,
    gap: 8,
  },
  legacyTitle: {
    fontSize: 14.5,
    fontWeight: "800",
    color: MCONNECT_COLORS.text,
  },
  legacyMeta: {
    fontSize: 12,
    color: MCONNECT_COLORS.textMuted,
  },
  ownerInfoBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: MCONNECT_COLORS.white,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: MCONNECT_COLORS.border,
    padding: 12,
  },
  ownerInfoText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: "600",
    color: MCONNECT_COLORS.textSecondary,
  },
});

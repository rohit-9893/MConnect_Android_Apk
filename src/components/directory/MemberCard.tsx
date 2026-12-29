import { Ionicons } from "@expo/vector-icons";
import React, { memo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import RemoteImageAvatar from "@/components/common/RemoteImageAvatar";
import {
  CompactHoursPill,
  CompactOfferBadge,
} from "@/components/business/BusinessInfoSections";
import { MCONNECT_COLORS } from "@/constants/mconnect";
import type {
  Member,
  PublicLinkedBusinessSummary,
  Shop,
} from "@/types/mconnect";
import {
  buildAllowlistedSharePayload,
  resolveCardBusinessDisplay,
} from "@/utils/cardPrivacy";
import { formatShortLocationBadge } from "@/utils/location";
import { callPhoneNumber, openMapsLocation, openWhatsAppChat } from "@/utils/linking";
import { saveOrShareVcf } from "@/utils/vcf";

interface MemberCardProps {
  member: Member;
  linkedShops?: Shop[];
  onViewCard: (memberId: string) => void;
  onOpenDetail?: (member: Member) => void;
}

function getInitials(name = ""): string {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "MC";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function formatDisplayMobile(mobile = ""): string {
  return mobile.replace(/^\+91/, "");
}

function MemberCard({
  member,
  linkedShops = [],
  onViewCard,
  onOpenDetail,
}: MemberCardProps) {
  const initials = getInitials(member.name);
  const sharePayload = buildAllowlistedSharePayload(member, null);
  const businessDisplay = resolveCardBusinessDisplay(member, null);
  const showBusinessInfo = member.visibility?.showBusinessInfo !== false;
  const linkedBusinesses: PublicLinkedBusinessSummary[] =
    showBusinessInfo && Array.isArray(member.linkedBusinesses)
      ? member.linkedBusinesses
      : [];
  const hasRegisteredBusinesses = linkedBusinesses.length > 0;
  const address = hasRegisteredBusinesses ? "" : businessDisplay.businessAddress;
  const products = hasRegisteredBusinesses ? [] : businessDisplay.products;
  const hasPublicMobile = Boolean(sharePayload.mobile);
  const shortMobile = formatDisplayMobile(sharePayload.mobile);

  const primarySummary =
    linkedBusinesses.find((b) => b.isPrimary) || linkedBusinesses[0] || null;
  const matchedPrimaryShop = primarySummary
    ? linkedShops.find((s) => s.id === primarySummary.id) || null
    : null;
  const shopOrderWa =
    matchedPrimaryShop?.whatsappNumber || matchedPrimaryShop?.mobile || "";

  return (
    <View style={styles.card}>
      {/* Tappable Header + Summary -> opens Member & Linked Shops Detail Sheet */}
      <Pressable
        onPress={() => onOpenDetail?.(member)}
        style={({ pressed }) => pressed && styles.pressedFade}
      >
        {/* Navy Card Header */}
        <View style={styles.cardHeader}>
          <View style={styles.headerLeft}>
            <RemoteImageAvatar
              uri={sharePayload.profilePhoto}
              containerStyle={styles.avatar}
              fallback={<Text style={styles.avatarText}>{initials}</Text>}
            />
            <View style={styles.identityCol}>
              <View style={styles.nameRow}>
                <Text numberOfLines={1} style={styles.memberName}>
                  {member.name}
                </Text>
                {member.verified ? (
                  <Ionicons name="checkmark-circle" size={16} color="#34D399" />
                ) : null}
              </View>
              <View style={styles.metaRow}>
                <Text style={styles.metaText}>
                  {member.gotra || "Maheshwari"}
                </Text>
                {member.memberCode ? (
                  <Text style={styles.abmmText}>{member.memberCode}</Text>
                ) : member.abmmId ? (
                  <Text style={styles.abmmText}>{member.abmmId}</Text>
                ) : null}
              </View>
            </View>
          </View>

          {formatShortLocationBadge(member.location, member.kshetra) ? (
            <View style={styles.kshetraBadge}>
              <Text style={styles.kshetraBadgeText}>
                {formatShortLocationBadge(member.location, member.kshetra).toUpperCase()}
              </Text>
            </View>
          ) : null}
        </View>

        {/* Card Summary Details */}
        <View style={styles.summaryBody}>
          {hasRegisteredBusinesses ? (
            <View style={{ gap: 8 }}>
              {linkedBusinesses.map((biz) => (
                <View key={biz.id} style={styles.registeredBizCard}>
                  <View style={styles.registeredBizTop}>
                    <Text
                      numberOfLines={1}
                      style={[styles.businessName, { flex: 1 }]}
                    >
                      {biz.name}
                      {biz.isPrimary ? " ★" : ""}
                    </Text>
                    <View style={styles.registeredBadge}>
                      <Text style={styles.registeredBadgeText}>Registered</Text>
                    </View>
                  </View>
                  <Text numberOfLines={1} style={styles.businessMeta}>
                    {[biz.designation, biz.category, biz.kshetra]
                      .filter(Boolean)
                      .join(" · ")}
                  </Text>
                  <View style={styles.registeredMetaRow}>
                    <CompactOfferBadge offer={biz.communityOffer} />
                    <CompactHoursPill hours={biz.businessHours} />
                    {biz.mapUrl ? (
                      <Pressable
                        onPress={() => openMapsLocation(biz.mapUrl!, biz.name)}
                        style={styles.inlineMapBtn}
                      >
                        <Ionicons
                          name="location-outline"
                          size={12}
                          color="#1D4ED8"
                        />
                        <Text style={styles.inlineMapText}>Map</Text>
                      </Pressable>
                    ) : null}
                  </View>
                </View>
              ))}
            </View>
          ) : showBusinessInfo &&
            businessDisplay.hasBusinessInfo &&
            businessDisplay.businessName ? (
            <View style={styles.infoRow}>
              <Ionicons
                name="briefcase-outline"
                size={15}
                color={MCONNECT_COLORS.goldDark}
                style={styles.infoIcon}
              />
              <View style={styles.infoContent}>
                <Text numberOfLines={1} style={styles.businessName}>
                  {businessDisplay.businessName}
                </Text>
                <Text numberOfLines={1} style={styles.businessMeta}>
                  {[businessDisplay.designation, businessDisplay.category]
                    .filter(Boolean)
                    .join(" · ")}
                  {" · Profile Info (Legacy)"}
                </Text>
              </View>
            </View>
          ) : null}

          {address ? (
            <View style={styles.infoRow}>
              <Ionicons
                name="location-outline"
                size={15}
                color={MCONNECT_COLORS.textMuted}
                style={styles.infoIcon}
              />
              <Text numberOfLines={2} style={styles.addressText}>
                {address}
              </Text>
            </View>
          ) : null}

          {products.length > 0 ? (
            <View style={styles.tagsWrap}>
              {products.slice(0, 3).map((tag) => (
                <View key={tag} style={styles.tagChip}>
                  <Ionicons
                    name="pricetag-outline"
                    size={11}
                    color={MCONNECT_COLORS.goldDark}
                  />
                  <Text style={styles.tagText}>{tag}</Text>
                </View>
              ))}
            </View>
          ) : null}

          <View style={styles.tapHintRow}>
            <Text style={styles.tapHintText}>
              {linkedBusinesses.length > 0
                ? "Tap card for shop products, Call & WhatsApp order"
                : "Tap card to view full Sadasya details"}
            </Text>
            <Ionicons
              name="chevron-forward"
              size={13}
              color={MCONNECT_COLORS.goldDark}
            />
          </View>
        </View>
      </Pressable>

      {/* Action Grid */}
      <View style={styles.actionsWrap}>
        <View style={styles.actionsGrid}>
          {hasPublicMobile ? (
            <>
              <Pressable
                onPress={() => callPhoneNumber(sharePayload.mobile)}
                style={[styles.actionBtn, styles.callBtn]}
              >
                <Ionicons name="call-outline" size={14} color="#1E293B" />
                <Text numberOfLines={1} style={styles.callBtnText}>
                  Call ({shortMobile})
                </Text>
              </Pressable>

              <Pressable
                onPress={() =>
                  openWhatsAppChat(
                    sharePayload.mobile,
                    `Jai Mahesh ${member.name} ji! Connecting with you via MConnect Indore Directory.`
                  )
                }
                style={[styles.actionBtn, styles.waBtn]}
              >
                <Ionicons
                  name="logo-whatsapp"
                  size={14}
                  color={MCONNECT_COLORS.whatsapp}
                />
                <Text style={styles.waBtnText}>WhatsApp</Text>
              </Pressable>
            </>
          ) : shopOrderWa && primarySummary ? (
            <>
              <Pressable
                onPress={() =>
                  callPhoneNumber(matchedPrimaryShop?.mobile || shopOrderWa)
                }
                style={[styles.actionBtn, styles.callBtn]}
              >
                <Ionicons name="call-outline" size={14} color="#1E293B" />
                <Text numberOfLines={1} style={styles.callBtnText}>
                  Call Shop
                </Text>
              </Pressable>

              <Pressable
                onPress={() =>
                  openWhatsAppChat(
                    shopOrderWa,
                    `Jai Mahesh! MConnect Directory par aapki shop "${primarySummary.name}" dekhi. Mujhe kuch saman / product ke baare mein jaankari chahiye.`
                  )
                }
                style={[styles.actionBtn, styles.waBtn]}
              >
                <Ionicons
                  name="logo-whatsapp"
                  size={14}
                  color={MCONNECT_COLORS.whatsapp}
                />
                <Text style={styles.waBtnText}>WhatsApp Order</Text>
              </Pressable>
            </>
          ) : (
            <Pressable
              onPress={() => onOpenDetail?.(member)}
              style={styles.privateContactBanner}
            >
              <Ionicons
                name="lock-closed-outline"
                size={13}
                color={MCONNECT_COLORS.textMuted}
              />
              <Text style={styles.privateContactText}>
                {linkedBusinesses.length > 0
                  ? "View Shop Contact & Details"
                  : "Mobile contact private · View Details"}
              </Text>
            </Pressable>
          )}

          <Pressable
            onPress={() => onViewCard(member.id)}
            style={[styles.actionBtn, styles.cardBtn]}
          >
            <Ionicons
              name="qr-code-outline"
              size={14}
              color={MCONNECT_COLORS.navy}
            />
            <Text style={styles.cardBtnText}>MConnect Card</Text>
          </Pressable>

          <Pressable
            onPress={() => saveOrShareVcf(member)}
            style={[styles.actionBtn, styles.saveBtn]}
          >
            <Ionicons name="download-outline" size={14} color="#334155" />
            <Text style={styles.saveBtnText}>Save Contact</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: MCONNECT_COLORS.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: MCONNECT_COLORS.border,
    overflow: "hidden",
    marginBottom: 14,
  },
  cardHeader: {
    backgroundColor: MCONNECT_COLORS.navy,
    padding: 14,
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 8,
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    flex: 1,
  },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: MCONNECT_COLORS.gold,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: {
    fontSize: 14,
    fontWeight: "900",
    color: MCONNECT_COLORS.navy,
  },
  identityCol: {
    flex: 1,
  },
  nameRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  memberName: {
    fontSize: 15,
    fontWeight: "800",
    color: MCONNECT_COLORS.white,
    flexShrink: 1,
  },
  metaRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    columnGap: 8,
    rowGap: 2,
    marginTop: 3,
  },
  metaText: {
    fontSize: 11,
    color: "#CBD5E1",
  },
  abmmText: {
    fontSize: 11,
    fontWeight: "700",
    color: MCONNECT_COLORS.gold,
  },
  kshetraBadge: {
    backgroundColor: "rgba(255,255,255,0.12)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.18)",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  kshetraBadgeText: {
    fontSize: 9.5,
    fontWeight: "800",
    color: "#F8FAFC",
    letterSpacing: 0.4,
  },
  cardBody: {
    padding: 14,
    gap: 10,
  },
  pressedFade: {
    opacity: 0.9,
  },
  summaryBody: {
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 8,
    gap: 9,
  },
  registeredBizCard: {
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: MCONNECT_COLORS.border,
    borderRadius: 10,
    padding: 9,
    gap: 4,
  },
  registeredBizTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 6,
  },
  registeredBadge: {
    backgroundColor: MCONNECT_COLORS.whatsappBg,
    borderWidth: 1,
    borderColor: MCONNECT_COLORS.whatsappBorder,
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 999,
  },
  registeredBadgeText: {
    fontSize: 9.5,
    fontWeight: "800",
    color: MCONNECT_COLORS.whatsapp,
  },
  registeredMetaRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 6,
    marginTop: 2,
  },
  inlineMapBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
  },
  inlineMapText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#1D4ED8",
  },
  tapHintRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: 3,
  },
  tapHintText: {
    fontSize: 11,
    fontWeight: "700",
    color: MCONNECT_COLORS.goldDark,
  },
  actionsWrap: {
    paddingHorizontal: 14,
    paddingBottom: 14,
    paddingTop: 2,
  },
  infoRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
  },
  infoIcon: {
    marginTop: 2,
  },
  infoContent: {
    flex: 1,
  },
  businessName: {
    fontSize: 14,
    fontWeight: "800",
    color: MCONNECT_COLORS.text,
  },
  businessMeta: {
    fontSize: 12,
    color: MCONNECT_COLORS.textMuted,
    marginTop: 1,
  },
  addressText: {
    flex: 1,
    fontSize: 12,
    color: MCONNECT_COLORS.textSecondary,
    lineHeight: 17,
  },
  tagsWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  tagChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#FFFBEB",
    borderWidth: 1,
    borderColor: MCONNECT_COLORS.goldBorder,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  tagText: {
    fontSize: 11,
    fontWeight: "600",
    color: "#78350F",
  },
  actionsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 2,
  },
  actionBtn: {
    width: "48.5%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 9,
    paddingHorizontal: 8,
    borderRadius: 10,
  },
  callBtn: {
    backgroundColor: "#F1F5F9",
  },
  callBtnText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#1E293B",
    flexShrink: 1,
  },
  waBtn: {
    backgroundColor: MCONNECT_COLORS.whatsappBg,
    borderWidth: 1,
    borderColor: MCONNECT_COLORS.whatsappBorder,
  },
  waBtnText: {
    fontSize: 12,
    fontWeight: "700",
    color: MCONNECT_COLORS.whatsapp,
  },
  privateContactBanner: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: MCONNECT_COLORS.border,
    paddingVertical: 7,
    borderRadius: 8,
  },
  privateContactText: {
    fontSize: 11.5,
    fontWeight: "600",
    color: MCONNECT_COLORS.textMuted,
  },
  cardBtn: {
    backgroundColor: MCONNECT_COLORS.gold,
  },
  cardBtnText: {
    fontSize: 12,
    fontWeight: "800",
    color: MCONNECT_COLORS.navy,
  },
  saveBtn: {
    backgroundColor: MCONNECT_COLORS.white,
    borderWidth: 1,
    borderColor: MCONNECT_COLORS.border,
  },
  saveBtnText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#334155",
  },
});

export default memo(MemberCard);

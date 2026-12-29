import { Ionicons } from "@expo/vector-icons";
import React, { memo, useState } from "react";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";
import {
  BusinessHoursDetailView,
  CommunityOfferBanner,
  CompactHoursPill,
  CompactOfferBadge,
} from "@/components/business/BusinessInfoSections";
import RemoteImageAvatar from "@/components/common/RemoteImageAvatar";
import { MCONNECT_COLORS } from "@/constants/mconnect";
import type { Shop } from "@/types/mconnect";
import {
  callPhoneNumber,
  openMapsLocation,
  openWebsiteUrl,
  openWhatsAppChat,
} from "@/utils/linking";
import {
  formatCoarseLocationLabel,
  formatShortLocationBadge,
} from "@/utils/location";

interface ShopCardProps {
  shop: Shop;
  canManage: boolean;
  onEdit: (shop: Shop) => void;
  onArchive: (shopId: string) => void;
  onOpenDetail?: (shop: Shop) => void;
}

function ShopCard({
  shop,
  canManage,
  onEdit,
  onArchive,
  onOpenDetail,
}: ShopCardProps) {
  const [showDetails, setShowDetails] = useState(false);
  const products = Array.isArray(shop.products) ? shop.products : [];
  const callNumber = shop.mobile;
  const waNumber = shop.whatsappNumber || shop.mobile;
  const publicOffer = shop.publicCommunityOffer ?? null;

  const handleConfirmArchive = () => {
    Alert.alert(
      "Archive Business",
      `Kya aap "${shop.name}" ko directory se archive karna chahte hain?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Archive",
          style: "destructive",
          onPress: () => onArchive(shop.id),
        },
      ]
    );
  };

  return (
    <View style={styles.card}>
      {/* Tappable Header + Description -> opens Shop Detail Sheet */}
      <Pressable
        onPress={() => onOpenDetail?.(shop)}
        style={({ pressed }) => pressed && { opacity: 0.9 }}
      >
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <RemoteImageAvatar
              uri={shop.logoUrl}
              containerStyle={styles.storeIconBox}
              fallback={
                <Ionicons
                  name="storefront"
                  size={18}
                  color={MCONNECT_COLORS.gold}
                />
              }
            />
            <View style={styles.titleCol}>
              <Text numberOfLines={1} style={styles.shopName}>
                {shop.name}
              </Text>
              <Text numberOfLines={1} style={styles.shopMeta}>
                {[shop.category, shop.ownerName].filter(Boolean).join(" · ")}
              </Text>
            </View>
          </View>
          {formatShortLocationBadge(shop.location, shop.kshetra) ? (
            <View style={styles.kshetraPill}>
              <Text style={styles.kshetraText}>
                {formatShortLocationBadge(shop.location, shop.kshetra).toUpperCase()}
              </Text>
            </View>
          ) : null}
        </View>

        <View style={styles.summaryArea}>
          {publicOffer || shop.businessHours ? (
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
              <CompactOfferBadge offer={publicOffer} />
              <CompactHoursPill hours={shop.businessHours} />
            </View>
          ) : null}

          {shop.description ? (
            <Text numberOfLines={2} style={styles.descriptionText}>
              {shop.description}
            </Text>
          ) : null}

          {products.length > 0 ? (
            <View style={styles.tagsRow}>
              {products.slice(0, 4).map((item) => (
                <View key={item} style={styles.tagChip}>
                  <Text style={styles.tagText}>{item}</Text>
                </View>
              ))}
            </View>
          ) : null}

          <View style={styles.tapHintRow}>
            <Text style={styles.tapHintText}>Tap for shop details &amp; order</Text>
            <Ionicons
              name="chevron-forward"
              size={13}
              color={MCONNECT_COLORS.goldDark}
            />
          </View>
        </View>
      </Pressable>

      <View style={styles.body}>
        {shop.address || shop.mapUrl ? (
          <View style={styles.addressRow}>
            <View style={styles.addressLeft}>
              <Ionicons
                name="location-outline"
                size={14}
                color="#64748B"
                style={{ marginTop: 2 }}
              />
              <Text numberOfLines={2} style={styles.infoText}>
                {shop.address ||
                  formatCoarseLocationLabel(shop.location, shop.kshetra) ||
                  "Location unavailable"}
              </Text>
            </View>
            <Pressable
              onPress={() =>
                openMapsLocation(
                  shop.mapUrl,
                  shop.address ||
                    [
                      shop.name,
                      formatCoarseLocationLabel(shop.location, shop.kshetra),
                    ]
                      .filter(Boolean)
                      .join(", ")
                )
              }
              style={styles.mapLinkBtn}
            >
              <Text style={styles.mapLinkText}>Map</Text>
              <Ionicons name="open-outline" size={12} color="#1D4ED8" />
            </Pressable>
          </View>
        ) : null}

        {shop.website ? (
          <Pressable
            onPress={() => openWebsiteUrl(shop.website)}
            style={styles.websiteRow}
          >
            <Ionicons name="globe-outline" size={14} color="#1D4ED8" />
            <Text numberOfLines={1} style={styles.websiteText}>
              {shop.website}
            </Text>
          </Pressable>
        ) : null}

        <Pressable
          onPress={() => setShowDetails((prev) => !prev)}
          style={styles.inlineToggleBtn}
        >
          <Ionicons
            name={showDetails ? "chevron-up" : "time-outline"}
            size={14}
            color={MCONNECT_COLORS.navy}
          />
          <Text style={styles.inlineToggleText}>
            {showDetails ? "Hide Details & Hours" : "View Hours & Offer Details"}
          </Text>
        </Pressable>

        {showDetails ? (
          <View style={{ gap: 8 }}>
            <CommunityOfferBanner offer={publicOffer} />
            <BusinessHoursDetailView hours={shop.businessHours} />
          </View>
        ) : null}
        {/* Contact Actions (shown when visible) */}
        {callNumber || waNumber ? (
          <View style={styles.actionsRow}>
            {callNumber ? (
              <Pressable
                onPress={() => callPhoneNumber(callNumber)}
                style={[styles.halfBtn, styles.callBtn]}
              >
                <Ionicons name="call-outline" size={14} color="#1E293B" />
                <Text style={styles.callBtnText}>Call Shop</Text>
              </Pressable>
            ) : null}

            {waNumber ? (
              <Pressable
                onPress={() =>
                  openWhatsAppChat(
                    waNumber,
                    `Jai Mahesh! Saw your business "${shop.name}" on MConnect Indore Directory.`
                  )
                }
                style={[styles.halfBtn, styles.waBtn]}
              >
                <Ionicons
                  name="logo-whatsapp"
                  size={14}
                  color={MCONNECT_COLORS.whatsapp}
                />
                <Text style={styles.waBtnText}>WhatsApp Order</Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}

        {canManage ? (
          <View style={styles.manageRow}>
            <Pressable
              onPress={() => onEdit(shop)}
              style={[styles.manageBtn, styles.editBtn]}
            >
              <Ionicons name="create-outline" size={14} color="#334155" />
              <Text style={styles.editText}>Edit Business</Text>
            </Pressable>
            <Pressable
              onPress={handleConfirmArchive}
              style={[styles.manageBtn, styles.deleteBtn]}
            >
              <Ionicons
                name="archive-outline"
                size={14}
                color={MCONNECT_COLORS.danger}
              />
              <Text style={styles.deleteText}>Archive</Text>
            </Pressable>
          </View>
        ) : null}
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
  header: {
    backgroundColor: "#FFFBEB",
    borderBottomWidth: 1,
    borderBottomColor: "#F1F5F9",
    padding: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    flex: 1,
  },
  storeIconBox: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: MCONNECT_COLORS.navy,
    alignItems: "center",
    justifyContent: "center",
  },
  titleCol: {
    flex: 1,
  },
  shopName: {
    fontSize: 15,
    fontWeight: "800",
    color: MCONNECT_COLORS.text,
  },
  shopMeta: {
    fontSize: 11.5,
    color: MCONNECT_COLORS.textMuted,
    marginTop: 1,
  },
  kshetraPill: {
    backgroundColor: MCONNECT_COLORS.navy,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  kshetraText: {
    fontSize: 9.5,
    fontWeight: "800",
    color: MCONNECT_COLORS.gold,
  },
  body: {
    paddingHorizontal: 14,
    paddingBottom: 14,
    paddingTop: 2,
    gap: 10,
  },
  summaryArea: {
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 8,
    gap: 8,
  },
  inlineToggleBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: MCONNECT_COLORS.border,
    backgroundColor: "#F8FAFC",
  },
  inlineToggleText: {
    fontSize: 12,
    fontWeight: "700",
    color: MCONNECT_COLORS.navy,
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
  descriptionText: {
    fontSize: 12.5,
    color: MCONNECT_COLORS.textSecondary,
    lineHeight: 18,
  },
  addressRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 8,
  },
  addressLeft: {
    flex: 1,
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 6,
  },
  infoText: {
    fontSize: 12,
    color: MCONNECT_COLORS.textSecondary,
    flex: 1,
    lineHeight: 17,
  },
  mapLinkBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  mapLinkText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#1D4ED8",
  },
  websiteRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  websiteText: {
    fontSize: 12,
    color: "#1D4ED8",
    fontWeight: "600",
    flex: 1,
  },
  tagsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  tagChip: {
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: MCONNECT_COLORS.border,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  tagText: {
    fontSize: 11,
    fontWeight: "600",
    color: "#334155",
  },
  actionsRow: {
    flexDirection: "row",
    gap: 8,
  },
  halfBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 9,
    borderRadius: 10,
  },
  callBtn: {
    backgroundColor: "#F1F5F9",
  },
  callBtnText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#1E293B",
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
  manageRow: {
    flexDirection: "row",
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: "#F1F5F9",
    paddingTop: 10,
  },
  manageBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
  },
  editBtn: {
    backgroundColor: MCONNECT_COLORS.white,
    borderColor: MCONNECT_COLORS.border,
  },
  editText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#334155",
  },
  deleteBtn: {
    backgroundColor: MCONNECT_COLORS.dangerBg,
    borderColor: MCONNECT_COLORS.dangerBorder,
  },
  deleteText: {
    fontSize: 12,
    fontWeight: "700",
    color: MCONNECT_COLORS.danger,
  },
});

export default memo(ShopCard);

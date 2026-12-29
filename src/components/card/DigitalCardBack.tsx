import { Ionicons } from "@expo/vector-icons";
import React, { memo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { CARD_THEMES, MCONNECT_COLORS } from "@/constants/mconnect";
import type { CardThemeId, Member, Shop } from "@/types/mconnect";
import { resolveCardBusinessDisplay } from "@/utils/cardPrivacy";
import { formatCoarseLocationLabel } from "@/utils/location";
import { openMapsLocation, openWebsiteUrl } from "@/utils/linking";

interface DigitalCardBackProps {
  member: Member;
  linkedBusiness?: Shop | null;
  themeId: CardThemeId;
  onFlip: () => void;
}

function DigitalCardBack({
  member,
  linkedBusiness = null,
  themeId,
  onFlip,
}: DigitalCardBackProps) {
  const theme =
    CARD_THEMES[themeId || member.cardTheme] || CARD_THEMES["royal-gold-navy"];
  const businessDisplay = resolveCardBusinessDisplay(member, linkedBusiness);
  const products = businessDisplay.products;
  const hasBusinessLocation = Boolean(
    businessDisplay.businessAddress || businessDisplay.businessMapUrl
  );

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: theme.bgSecondary,
          borderColor: theme.borderColor,
        },
      ]}
    >
      {/* Top Header */}
      <View style={styles.topRow}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.eyebrow, { color: theme.accentColor }]}>
            {businessDisplay.sourceKind === "registered"
              ? "MCONNECT · LINKED BUSINESS"
              : "MCONNECT · IDENTITY & KSHETRA"}
          </Text>
          <Text numberOfLines={1} style={styles.nameText}>
            {member.name}
          </Text>
        </View>
        {member.memberCode ? (
          <View style={styles.idPill}>
            <Text style={[styles.idText, { color: theme.accentColor }]}>
              {member.memberCode}
            </Text>
          </View>
        ) : member.abmmId ? (
          <View style={styles.idPill}>
            <Text style={[styles.idText, { color: theme.accentColor }]}>
              {member.abmmId}
            </Text>
          </View>
        ) : null}
      </View>

      {/* Linked / Legacy Business Info (Never falls back to homeAddress) */}
      {businessDisplay.hasBusinessInfo ? (
        <View style={styles.locationBox}>
          <View style={styles.locationHeader}>
            <View style={styles.locLabelRow}>
              <Ionicons
                name={
                  businessDisplay.sourceKind === "registered"
                    ? "storefront-outline"
                    : "business-outline"
                }
                size={14}
                color={theme.accentColor}
              />
              <Text style={[styles.locLabel, { color: theme.accentColor }]}>
                {businessDisplay.sourceKind === "registered"
                  ? businessDisplay.businessName || "Approved Business"
                  : businessDisplay.businessName || "Profile Business Note"}
              </Text>
            </View>
            {hasBusinessLocation ? (
              <Pressable
                onPress={() =>
                  openMapsLocation(
                    businessDisplay.businessMapUrl,
                    businessDisplay.businessAddress ||
                      businessDisplay.businessName
                  )
                }
                style={styles.mapBtn}
              >
                <Text style={styles.mapText}>Maps</Text>
                <Ionicons name="open-outline" size={11} color="#6EE7B7" />
              </Pressable>
            ) : null}
          </View>
          <Text style={styles.locAddress}>
            {businessDisplay.businessAddress ||
              (businessDisplay.sourceKind === "registered"
                ? "Business address private/hidden"
                : "Business address not listed")}
          </Text>
        </View>
      ) : (
        <View style={styles.locationBox}>
          <View style={styles.locationHeader}>
            <View style={styles.locLabelRow}>
              <Ionicons
                name="card-outline"
                size={14}
                color={theme.accentColor}
              />
              <Text style={[styles.locLabel, { color: theme.accentColor }]}>
                Personal MConnect Card
              </Text>
            </View>
          </View>
          <Text style={styles.locAddress}>
            Is card par abhi koi registered approved business linked nahi hai.
          </Text>
        </View>
      )}

      {/* Coarse Location (Strictly omits private postalCode, coordinates, homeAddress & homeMapUrl) */}
      <View style={styles.locationBox}>
        <View style={styles.locationHeader}>
          <View style={styles.locLabelRow}>
            <Ionicons
              name="shield-checkmark-outline"
              size={14}
              color={theme.accentColor}
            />
            <Text style={[styles.locLabel, { color: theme.accentColor }]}>
              Community Location
            </Text>
          </View>
        </View>
        <Text style={styles.locAddress}>
          {`${
            formatCoarseLocationLabel(member.location, member.kshetra) ||
            "Location unavailable"
          } · Home details private`}
        </Text>
        {member.memberCode && member.abmmId ? (
          <Text style={[styles.locAddress, { fontSize: 10.5, opacity: 0.78 }]}>
            Legacy ABMM ID: {member.abmmId}
          </Text>
        ) : null}
      </View>

      {/* Website */}
      {businessDisplay.website ? (
        <Pressable
          onPress={() => openWebsiteUrl(businessDisplay.website)}
          style={styles.websiteRow}
        >
          <Ionicons
            name="globe-outline"
            size={14}
            color={theme.accentColor}
          />
          <Text numberOfLines={1} style={styles.websiteText}>
            {businessDisplay.website}
          </Text>
        </Pressable>
      ) : null}

      {/* Products */}
      {products.length > 0 ? (
        <View style={styles.productsBlock}>
          <Text style={styles.productsLabel}>PRODUCTS &amp; EXPERTISE</Text>
          <View style={styles.tagsWrap}>
            {products.map((item) => (
              <View
                key={item}
                style={[styles.tagPill, { backgroundColor: theme.tagBg }]}
              >
                <Ionicons
                  name="pricetag-outline"
                  size={10}
                  color={theme.accentColor}
                />
                <Text style={[styles.tagText, { color: theme.tagText }]}>
                  {item}
                </Text>
              </View>
            ))}
          </View>
        </View>
      ) : null}

      {/* Footer */}
      <View style={styles.footerRow}>
        <Text style={styles.footerSub}>
          All India Maheshwari Samaj · Indore
        </Text>
        <Pressable onPress={onFlip} style={styles.flipBtn}>
          <Ionicons name="sync" size={13} color={MCONNECT_COLORS.white} />
          <Text style={styles.flipBtnText}>Flip to Front</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 22,
    borderWidth: 1.5,
    padding: 18,
    gap: 11,
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.22,
    shadowRadius: 14,
    elevation: 8,
  },
  topRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255,255,255,0.12)",
    paddingBottom: 10,
    gap: 8,
  },
  eyebrow: {
    fontSize: 10.5,
    fontWeight: "900",
    letterSpacing: 1,
  },
  nameText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#E2E8F0",
    marginTop: 2,
  },
  idPill: {
    backgroundColor: "rgba(255,255,255,0.1)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.16)",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  idText: {
    fontSize: 10.5,
    fontWeight: "800",
  },
  locationBox: {
    backgroundColor: "rgba(255,255,255,0.07)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    borderRadius: 14,
    padding: 11,
    gap: 4,
  },
  locationHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  locLabelRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  locLabel: {
    fontSize: 11.5,
    fontWeight: "800",
  },
  mapBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
  },
  mapText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#6EE7B7",
  },
  locAddress: {
    fontSize: 12,
    color: "#E2E8F0",
    lineHeight: 17,
  },
  websiteRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  websiteText: {
    flex: 1,
    fontSize: 12,
    color: "#FDE68A",
    textDecorationLine: "underline",
  },
  productsBlock: {
    gap: 6,
  },
  productsLabel: {
    fontSize: 10,
    fontWeight: "800",
    color: "#CBD5E1",
    letterSpacing: 0.6,
  },
  tagsWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 5,
  },
  tagPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.14)",
  },
  tagText: {
    fontSize: 10.5,
    fontWeight: "600",
  },
  footerRow: {
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.12)",
    paddingTop: 10,
    marginTop: 2,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  footerSub: {
    fontSize: 11,
    color: "#CBD5E1",
  },
  flipBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "rgba(255,255,255,0.12)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.2)",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  flipBtnText: {
    fontSize: 11.5,
    fontWeight: "700",
    color: MCONNECT_COLORS.white,
  },
});

export default memo(DigitalCardBack);

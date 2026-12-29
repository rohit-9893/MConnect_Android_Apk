import { Ionicons } from "@expo/vector-icons";
import React, { memo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import QRCode from "react-native-qrcode-svg";
import RemoteImageAvatar from "@/components/common/RemoteImageAvatar";
import { CARD_THEMES, MCONNECT_COLORS } from "@/constants/mconnect";
import type { CardThemeId, Member, Shop } from "@/types/mconnect";
import {
  buildAllowlistedSharePayload,
  resolveCardBusinessDisplay,
} from "@/utils/cardPrivacy";
import { formatShortLocationBadge } from "@/utils/location";
import { formatIndianMobile } from "@/utils/linking";
import { generateVcfContent } from "@/utils/vcf";

interface DigitalCardFrontProps {
  member: Member;
  linkedBusiness?: Shop | null;
  themeId: CardThemeId;
  onFlip: () => void;
}

function DigitalCardFront({
  member,
  linkedBusiness = null,
  themeId,
  onFlip,
}: DigitalCardFrontProps) {
  const theme =
    CARD_THEMES[themeId || member.cardTheme] || CARD_THEMES["royal-gold-navy"];
  const sharePayload = buildAllowlistedSharePayload(member, linkedBusiness);
  const businessDisplay = resolveCardBusinessDisplay(member, linkedBusiness);
  const products = businessDisplay.products;
  const qrPayload = generateVcfContent(member, linkedBusiness);
  const formattedMobile = formatIndianMobile(
    sharePayload.mobile || sharePayload.businessPhone
  );
  const visiblePhoto = sharePayload.profilePhoto;

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: theme.bgPrimary,
          borderColor: theme.borderColor,
        },
      ]}
    >
      {/* Top Row: Brand + Chip & NFC */}
      <View style={styles.topRow}>
        <View style={styles.brandRow}>
          <RemoteImageAvatar
            uri={visiblePhoto}
            containerStyle={styles.logoBadge}
            fallback={<Text style={styles.logoText}>M</Text>}
          />
          <View>
            <Text style={[styles.brandEyebrow, { color: theme.accentColor }]}>
              MCONNECT CARD
            </Text>
            <Text style={styles.brandSub}>
              M Connect · Smart Digital Identity
            </Text>
          </View>
        </View>

        <View style={styles.chipRow}>
          <View style={styles.smartChip}>
            <View style={styles.smartChipInner} />
          </View>
          <Ionicons
            name="wifi"
            size={18}
            color={theme.accentColor}
            style={styles.nfcIcon}
          />
        </View>
      </View>

      {/* Meta Line */}
      <View style={styles.metaRow}>
        <Ionicons name="shield-checkmark" size={14} color="#34D399" />
        {member.memberCode ? (
          <Text style={[styles.metaId, { color: theme.accentColor }]}>
            {member.memberCode}
          </Text>
        ) : member.abmmId ? (
          <Text style={[styles.metaId, { color: theme.accentColor }]}>
            ABMM: {member.abmmId}
          </Text>
        ) : null}
        {formatShortLocationBadge(member.location, member.kshetra) ? (
          <Text style={styles.metaPlain}>
            · {formatShortLocationBadge(member.location, member.kshetra)}
          </Text>
        ) : null}
        {member.gotra ? (
          <Text style={styles.metaPlain}>· गोत्र: {member.gotra}</Text>
        ) : null}
      </View>

      {/* Identity + QR Split */}
      <View style={styles.splitRow}>
        <View style={styles.identityCol}>
          <Text numberOfLines={2} style={styles.nameText}>
            {member.name}
          </Text>

          {businessDisplay.hasBusinessInfo && businessDisplay.businessName ? (
            <View style={styles.bizRow}>
              <Ionicons
                name={
                  businessDisplay.sourceKind === "registered"
                    ? "storefront-outline"
                    : "briefcase-outline"
                }
                size={14}
                color={theme.accentColor}
              />
              <Text
                numberOfLines={1}
                style={[styles.bizText, { color: theme.accentColor }]}
              >
                {businessDisplay.businessName}
              </Text>
              {businessDisplay.sourceKind === "registered" ? (
                <View style={styles.approvedBizPill}>
                  <Text style={styles.approvedBizText}>APPROVED</Text>
                </View>
              ) : null}
            </View>
          ) : null}

          {businessDisplay.hasBusinessInfo &&
          (businessDisplay.designation || businessDisplay.category) ? (
            <Text numberOfLines={1} style={styles.roleText}>
              {[businessDisplay.designation, businessDisplay.category]
                .filter(Boolean)
                .join(" · ")}
            </Text>
          ) : null}

          {products.length > 0 ? (
            <View style={styles.tagsWrap}>
              {products.slice(0, 3).map((tag) => (
                <View
                  key={tag}
                  style={[styles.tagPill, { backgroundColor: theme.tagBg }]}
                >
                  <Text style={[styles.tagText, { color: theme.tagText }]}>
                    {tag}
                  </Text>
                </View>
              ))}
            </View>
          ) : null}
        </View>

        <View style={styles.qrBox}>
          <QRCode value={qrPayload} size={84} ecl="M" />
          <Text style={styles.qrCaption}>SCAN TO SAVE</Text>
        </View>
      </View>

      {/* Contact Strip */}
      <View style={styles.contactStrip}>
        {formattedMobile ? (
          <View style={styles.contactRow}>
            <Ionicons
              name="call-outline"
              size={13}
              color={theme.accentColor}
            />
            <Text style={styles.contactText}>{formattedMobile}</Text>
          </View>
        ) : null}
        {member.email ? (
          <View style={styles.contactRow}>
            <Ionicons
              name="mail-outline"
              size={13}
              color={theme.accentColor}
            />
            <Text numberOfLines={1} style={styles.contactText}>
              {member.email}
            </Text>
          </View>
        ) : null}
        {businessDisplay.businessAddress ? (
          <View style={styles.contactRow}>
            <Ionicons
              name="location-outline"
              size={13}
              color={theme.accentColor}
            />
            <Text numberOfLines={1} style={styles.contactText}>
              {businessDisplay.businessAddress}
            </Text>
          </View>
        ) : null}
      </View>

      {/* Footer */}
      <View style={styles.footerRow}>
        <View style={styles.verifiedRow}>
          <Ionicons name="sparkles" size={13} color={theme.accentColor} />
          <Text style={[styles.verifiedText, { color: theme.accentColor }]}>
            Verified MConnect Card
          </Text>
        </View>

        <Pressable onPress={onFlip} style={styles.flipBtn}>
          <Ionicons name="sync" size={13} color={MCONNECT_COLORS.white} />
          <Text style={styles.flipBtnText}>Flip to Back</Text>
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
    gap: 12,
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
    gap: 10,
  },
  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    flex: 1,
  },
  logoBadge: {
    width: 34,
    height: 34,
    borderRadius: 9,
    backgroundColor: MCONNECT_COLORS.gold,
    alignItems: "center",
    justifyContent: "center",
  },
  logoText: {
    fontSize: 17,
    fontWeight: "900",
    color: MCONNECT_COLORS.navy,
  },
  brandEyebrow: {
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 1.1,
  },
  brandSub: {
    fontSize: 10.5,
    color: "#CBD5E1",
  },
  chipRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  smartChip: {
    width: 34,
    height: 24,
    borderRadius: 6,
    backgroundColor: "#F59E0B",
    padding: 3,
    justifyContent: "center",
  },
  smartChipInner: {
    flex: 1,
    borderRadius: 3,
    borderWidth: 1,
    borderColor: "rgba(0,0,0,0.22)",
  },
  nfcIcon: {
    transform: [{ rotate: "90deg" }],
  },
  metaRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 5,
  },
  metaId: {
    fontSize: 11.5,
    fontWeight: "700",
  },
  metaPlain: {
    fontSize: 11.5,
    color: "#E2E8F0",
  },
  splitRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
  },
  identityCol: {
    flex: 1,
    gap: 3,
  },
  nameText: {
    fontSize: 22,
    fontWeight: "900",
    color: MCONNECT_COLORS.white,
    letterSpacing: -0.3,
  },
  bizRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginTop: 2,
  },
  bizText: {
    fontSize: 13,
    fontWeight: "700",
    flexShrink: 1,
  },
  approvedBizPill: {
    backgroundColor: "rgba(52, 211, 153, 0.16)",
    borderWidth: 1,
    borderColor: "rgba(52, 211, 153, 0.45)",
    borderRadius: 5,
    paddingHorizontal: 5,
    paddingVertical: 1.5,
  },
  approvedBizText: {
    fontSize: 8.5,
    fontWeight: "800",
    color: "#6EE7B7",
    letterSpacing: 0.4,
  },
  roleText: {
    fontSize: 11,
    color: "#CBD5E1",
  },
  tagsWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 5,
    marginTop: 6,
  },
  tagPill: {
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.14)",
  },
  tagText: {
    fontSize: 10,
    fontWeight: "600",
  },
  qrBox: {
    backgroundColor: MCONNECT_COLORS.white,
    padding: 8,
    borderRadius: 14,
    alignItems: "center",
  },
  qrCaption: {
    marginTop: 4,
    fontSize: 8.5,
    fontWeight: "900",
    letterSpacing: 0.6,
    color: MCONNECT_COLORS.navy,
  },
  contactStrip: {
    gap: 5,
    marginTop: 2,
  },
  contactRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },
  contactText: {
    flex: 1,
    fontSize: 11.5,
    color: "#E2E8F0",
  },
  footerRow: {
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.12)",
    paddingTop: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  verifiedRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  verifiedText: {
    fontSize: 11.5,
    fontWeight: "600",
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

export default memo(DigitalCardFront);

import { Ionicons } from "@expo/vector-icons";
import React, { memo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { MCONNECT_COLORS } from "@/constants/mconnect";
import type { Member, Shop } from "@/types/mconnect";
import { openWhatsAppChat } from "@/utils/linking";
import {
  buildCardShareMessage,
  saveOrShareVcf,
  shareCardDetails,
} from "@/utils/vcf";

interface CardActionsProps {
  member: Member;
  linkedBusiness?: Shop | null;
  canEdit: boolean;
  onOpenShareQr: () => void;
  onEditDetails: (member: Member) => void;
  onRegisterBusiness?: () => void;
  onOpenScanner: () => void;
}

function CardActions({
  member,
  linkedBusiness = null,
  canEdit,
  onOpenShareQr,
  onEditDetails,
  onRegisterBusiness,
  onOpenScanner,
}: CardActionsProps) {
  return (
    <View style={styles.container}>
      {/* Row 1: Primary Actions */}
      <View style={styles.primaryRow}>
        <Pressable
          onPress={onOpenShareQr}
          style={[styles.primaryBtn, styles.goldBtn]}
        >
          <Ionicons name="qr-code" size={15} color={MCONNECT_COLORS.navy} />
          <Text style={styles.goldBtnText}>My Share QR</Text>
        </Pressable>

        <Pressable
          onPress={() => saveOrShareVcf(member, linkedBusiness)}
          style={[styles.primaryBtn, styles.navyBtn]}
        >
          <Ionicons
            name="download-outline"
            size={15}
            color={MCONNECT_COLORS.white}
          />
          <Text style={styles.navyBtnText}>Save .vcf</Text>
        </Pressable>

        <Pressable
          onPress={() =>
            openWhatsAppChat("", buildCardShareMessage(member, linkedBusiness))
          }
          style={[styles.primaryBtn, styles.waBtn]}
        >
          <Ionicons
            name="logo-whatsapp"
            size={15}
            color={MCONNECT_COLORS.white}
          />
          <Text style={styles.waBtnText}>WhatsApp</Text>
        </Pressable>
      </View>

      {/* Row 2: Secondary Actions */}
      <View style={styles.secondaryRow}>
        <Pressable
          onPress={() => shareCardDetails(member, linkedBusiness)}
          style={styles.outlineBtn}
        >
          <Ionicons name="share-social-outline" size={15} color="#334155" />
          <Text style={styles.outlineText}>Share Card</Text>
        </Pressable>

        {canEdit ? (
          <Pressable
            onPress={() => onEditDetails(member)}
            style={styles.outlineBtn}
          >
            <Ionicons name="create-outline" size={15} color="#334155" />
            <Text style={styles.outlineText}>Edit Details</Text>
          </Pressable>
        ) : null}
      </View>

      {onRegisterBusiness ? (
        <Pressable onPress={onRegisterBusiness} style={styles.registerBizStrip}>
          <View style={styles.registerBizLeft}>
            <View style={styles.registerBizIcon}>
              <Ionicons
                name="storefront-outline"
                size={18}
                color={MCONNECT_COLORS.navy}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.registerBizTitle}>
                Register Business (Optional)
              </Text>
              <Text style={styles.registerBizSub}>
                Apni shop / vyapar link karein aur Counter QR banayein
              </Text>
            </View>
          </View>
          <Ionicons
            name="chevron-forward"
            size={18}
            color={MCONNECT_COLORS.goldDark}
          />
        </Pressable>
      ) : null}

      {/* Counter QR Scanner Promo Strip */}
      <View style={styles.scannerStrip}>
        <View style={styles.scannerLeft}>
          <View style={styles.scannerIconBox}>
            <Ionicons name="qr-code" size={20} color={MCONNECT_COLORS.navy} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.scannerTitle}>Counter QR Scanner</Text>
            <Text style={styles.scannerSub}>
              Dukaan ka QR scan karein ya kisi member ka contact save karein
            </Text>
          </View>
        </View>

        <Pressable onPress={onOpenScanner} style={styles.scannerCta}>
          <Ionicons name="qr-code" size={14} color={MCONNECT_COLORS.navy} />
          <Text style={styles.scannerCtaText}>Open Scanner</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginTop: 18,
    gap: 12,
  },
  primaryRow: {
    flexDirection: "row",
    gap: 8,
  },
  primaryBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    paddingVertical: 11,
    paddingHorizontal: 8,
    borderRadius: 12,
  },
  goldBtn: {
    backgroundColor: MCONNECT_COLORS.gold,
  },
  goldBtnText: {
    fontSize: 12,
    fontWeight: "800",
    color: MCONNECT_COLORS.navy,
  },
  navyBtn: {
    backgroundColor: MCONNECT_COLORS.navy,
  },
  navyBtnText: {
    fontSize: 12,
    fontWeight: "700",
    color: MCONNECT_COLORS.white,
  },
  waBtn: {
    backgroundColor: MCONNECT_COLORS.whatsapp,
  },
  waBtnText: {
    fontSize: 12,
    fontWeight: "700",
    color: MCONNECT_COLORS.white,
  },
  secondaryRow: {
    flexDirection: "row",
    gap: 8,
  },
  outlineBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: MCONNECT_COLORS.white,
    borderWidth: 1,
    borderColor: MCONNECT_COLORS.border,
    paddingVertical: 10,
    borderRadius: 12,
  },
  outlineText: {
    fontSize: 12.5,
    fontWeight: "700",
    color: "#334155",
  },
  registerBizStrip: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    backgroundColor: "#FFFBEB",
    borderWidth: 1,
    borderColor: MCONNECT_COLORS.goldBorder,
    borderRadius: 14,
    padding: 12,
  },
  registerBizLeft: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  registerBizIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: MCONNECT_COLORS.gold,
    alignItems: "center",
    justifyContent: "center",
  },
  registerBizTitle: {
    fontSize: 13,
    fontWeight: "800",
    color: MCONNECT_COLORS.navy,
  },
  registerBizSub: {
    fontSize: 11,
    color: MCONNECT_COLORS.textMuted,
    marginTop: 1,
  },
  scannerStrip: {
    backgroundColor: MCONNECT_COLORS.white,
    borderWidth: 1,
    borderColor: MCONNECT_COLORS.border,
    borderRadius: 16,
    padding: 14,
    gap: 12,
  },
  scannerLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  scannerIconBox: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: MCONNECT_COLORS.gold,
    alignItems: "center",
    justifyContent: "center",
  },
  scannerTitle: {
    fontSize: 14,
    fontWeight: "800",
    color: MCONNECT_COLORS.text,
  },
  scannerSub: {
    fontSize: 11.5,
    color: MCONNECT_COLORS.textMuted,
    marginTop: 2,
    lineHeight: 16,
  },
  scannerCta: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: MCONNECT_COLORS.gold,
    paddingVertical: 10,
    borderRadius: 11,
  },
  scannerCtaText: {
    fontSize: 13,
    fontWeight: "800",
    color: MCONNECT_COLORS.navy,
  },
});

export default memo(CardActions);

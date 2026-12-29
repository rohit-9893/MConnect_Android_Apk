import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { MCONNECT_COLORS } from "@/constants/mconnect";
import type {
  BusinessHours,
  PublicCommunityOffer,
} from "@/types/mconnect";
import {
  BUSINESS_DAYS,
  DAY_LABELS,
  formatDayHoursLabel,
  formatOfferBadgeText,
  getCurrentIstDayKey,
  summarizeBusinessHoursCompact,
} from "@/utils/businessPhase3";

export function CompactOfferBadge({
  offer,
}: {
  offer?: PublicCommunityOffer | null;
}) {
  if (!offer || offer.enabled !== true) return null;
  return (
    <View style={styles.offerPill}>
      <Ionicons name="pricetag" size={11} color="#92400E" />
      <Text numberOfLines={1} style={styles.offerPillText}>
        {formatOfferBadgeText(offer)}
      </Text>
    </View>
  );
}

export function CompactHoursPill({
  hours,
  showMissingLabel = false,
}: {
  hours?: BusinessHours | null;
  showMissingLabel?: boolean;
}) {
  const summary = summarizeBusinessHoursCompact(hours);
  if (!summary) {
    if (!showMissingLabel) return null;
    return (
      <View style={[styles.hoursPill, styles.hoursPillNeutral]}>
        <Ionicons name="time-outline" size={11} color="#64748B" />
        <Text style={styles.hoursPillNeutralText}>Hours not provided</Text>
      </View>
    );
  }
  return (
    <View
      style={[
        styles.hoursPill,
        summary.isClosedToday ? styles.hoursPillClosed : styles.hoursPillOpen,
      ]}
    >
      <Ionicons
        name="time-outline"
        size={11}
        color={summary.isClosedToday ? MCONNECT_COLORS.danger : MCONNECT_COLORS.whatsapp}
      />
      <Text
        numberOfLines={1}
        style={[
          styles.hoursPillText,
          summary.isClosedToday ? styles.hoursTextClosed : styles.hoursTextOpen,
        ]}
      >
        {summary.label}
      </Text>
    </View>
  );
}

export function CommunityOfferBanner({
  offer,
}: {
  offer?: PublicCommunityOffer | null;
}) {
  if (!offer || offer.enabled !== true) return null;
  return (
    <View style={styles.offerCard}>
      <View style={styles.offerCardHeader}>
        <Ionicons name="pricetag" size={14} color={MCONNECT_COLORS.navy} />
        <Text style={styles.offerCardEyebrow}>COMMUNITY OFFER</Text>
        {typeof offer.discountPercent === "number" ? (
          <View style={styles.pctBadge}>
            <Text style={styles.pctBadgeText}>{offer.discountPercent}% OFF</Text>
          </View>
        ) : null}
      </View>
      <Text style={styles.offerTitle}>{offer.title}</Text>
      {offer.description ? (
        <Text style={styles.offerDesc}>{offer.description}</Text>
      ) : null}
      {offer.couponCode ? (
        <View style={styles.couponBox}>
          <Text style={styles.couponLabel}>CODE</Text>
          <Text style={styles.couponCode}>{offer.couponCode}</Text>
        </View>
      ) : null}
      <Text style={styles.offerDisclaimer}>
        Informational public offer — no in-app payment or checkout.
      </Text>
    </View>
  );
}

export function BusinessHoursDetailView({
  hours,
}: {
  hours?: BusinessHours | null;
}) {
  if (!hours || !hours.days) {
    return (
      <View style={styles.missingHoursBox}>
        <Ionicons name="time-outline" size={14} color={MCONNECT_COLORS.textMuted} />
        <Text style={styles.missingHoursText}>Hours not provided</Text>
      </View>
    );
  }

  const todayKey = getCurrentIstDayKey();

  return (
    <View style={styles.hoursBox}>
      <View style={styles.hoursBoxHeader}>
        <Ionicons name="time-outline" size={14} color={MCONNECT_COLORS.navy} />
        <Text style={styles.hoursBoxTitle}>Business Hours (IST)</Text>
      </View>
      {BUSINESS_DAYS.map((day) => {
        const isToday = day === todayKey;
        const entry = hours.days[day];
        const isClosed = !entry || entry.isClosed;
        return (
          <View
            key={day}
            style={[styles.hourRow, isToday && styles.hourRowToday]}
          >
            <Text style={[styles.hourDay, isToday && styles.hourDayToday]}>
              {DAY_LABELS[day].short}
              {isToday ? " (Today)" : ""}
            </Text>
            <Text
              style={[
                styles.hourVal,
                isClosed ? styles.hourValClosed : styles.hourValOpen,
              ]}
            >
              {formatDayHoursLabel(entry)}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  offerPill: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 5,
    backgroundColor: MCONNECT_COLORS.goldSoft,
    borderWidth: 1,
    borderColor: MCONNECT_COLORS.goldBorder,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    maxWidth: "100%",
  },
  offerPillText: {
    fontSize: 11,
    fontWeight: "800",
    color: "#78350F",
    flexShrink: 1,
  },
  hoursPill: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    borderWidth: 1,
  },
  hoursPillOpen: {
    backgroundColor: MCONNECT_COLORS.whatsappBg,
    borderColor: MCONNECT_COLORS.whatsappBorder,
  },
  hoursPillClosed: {
    backgroundColor: MCONNECT_COLORS.dangerBg,
    borderColor: MCONNECT_COLORS.dangerBorder,
  },
  hoursPillNeutral: {
    backgroundColor: "#F8FAFC",
    borderColor: MCONNECT_COLORS.border,
  },
  hoursPillText: {
    fontSize: 11,
    fontWeight: "700",
  },
  hoursPillNeutralText: {
    fontSize: 11,
    fontWeight: "600",
    color: MCONNECT_COLORS.textMuted,
  },
  hoursTextOpen: {
    color: MCONNECT_COLORS.whatsapp,
  },
  hoursTextClosed: {
    color: MCONNECT_COLORS.danger,
  },
  offerCard: {
    backgroundColor: "#FFFBEB",
    borderWidth: 1,
    borderColor: MCONNECT_COLORS.goldBorder,
    borderRadius: 12,
    padding: 12,
    gap: 6,
    width: "100%",
  },
  offerCardHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  offerCardEyebrow: {
    fontSize: 10,
    fontWeight: "800",
    color: MCONNECT_COLORS.navy,
    letterSpacing: 0.6,
    flex: 1,
  },
  pctBadge: {
    backgroundColor: MCONNECT_COLORS.navy,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  pctBadgeText: {
    fontSize: 10,
    fontWeight: "800",
    color: MCONNECT_COLORS.gold,
  },
  offerTitle: {
    fontSize: 14,
    fontWeight: "800",
    color: MCONNECT_COLORS.text,
  },
  offerDesc: {
    fontSize: 12,
    color: MCONNECT_COLORS.textSecondary,
    lineHeight: 17,
  },
  couponBox: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 6,
    backgroundColor: MCONNECT_COLORS.white,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: MCONNECT_COLORS.goldDark,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    marginTop: 2,
  },
  couponLabel: {
    fontSize: 9.5,
    fontWeight: "800",
    color: MCONNECT_COLORS.textMuted,
  },
  couponCode: {
    fontSize: 13,
    fontWeight: "900",
    color: MCONNECT_COLORS.navy,
    letterSpacing: 0.8,
  },
  offerDisclaimer: {
    fontSize: 10,
    color: "#78350F",
    marginTop: 2,
  },
  missingHoursBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: MCONNECT_COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    width: "100%",
  },
  missingHoursText: {
    fontSize: 12,
    fontWeight: "600",
    color: MCONNECT_COLORS.textMuted,
  },
  hoursBox: {
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: MCONNECT_COLORS.border,
    borderRadius: 12,
    padding: 10,
    gap: 4,
    width: "100%",
  },
  hoursBoxHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 4,
  },
  hoursBoxTitle: {
    fontSize: 12,
    fontWeight: "800",
    color: MCONNECT_COLORS.navy,
  },
  hourRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 3,
    paddingHorizontal: 6,
    borderRadius: 6,
  },
  hourRowToday: {
    backgroundColor: "#EFF6FF",
  },
  hourDay: {
    fontSize: 11.5,
    fontWeight: "600",
    color: MCONNECT_COLORS.textSecondary,
  },
  hourDayToday: {
    color: MCONNECT_COLORS.navy,
    fontWeight: "800",
  },
  hourVal: {
    fontSize: 11.5,
    fontWeight: "600",
  },
  hourValOpen: {
    color: MCONNECT_COLORS.text,
  },
  hourValClosed: {
    color: MCONNECT_COLORS.danger,
  },
});

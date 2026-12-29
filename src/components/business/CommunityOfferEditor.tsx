import { Ionicons } from "@expo/vector-icons";
import React, { useState } from "react";
import {
  Pressable,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";
import { MCONNECT_COLORS } from "@/constants/mconnect";
import { normalizeCouponCode } from "@/utils/businessPhase3";

export interface CommunityOfferDraftState {
  enabled: boolean;
  title: string;
  description: string;
  discountPercentText: string;
  couponCode: string;
}

interface CommunityOfferEditorProps {
  value: CommunityOfferDraftState;
  onChange: (next: CommunityOfferDraftState) => void;
  defaultExpanded?: boolean;
}

export default function CommunityOfferEditor({
  value,
  onChange,
  defaultExpanded = false,
}: CommunityOfferEditorProps) {
  const [expanded, setExpanded] = useState(
    defaultExpanded || value.enabled || Boolean(value.title)
  );

  const update = (patch: Partial<CommunityOfferDraftState>) => {
    onChange({ ...value, ...patch });
  };

  return (
    <View style={styles.container}>
      <Pressable
        onPress={() => setExpanded((prev) => !prev)}
        style={styles.headerRow}
      >
        <View style={styles.headerLeft}>
          <Ionicons
            name="pricetag-outline"
            size={16}
            color={MCONNECT_COLORS.goldDark}
          />
          <View style={{ flex: 1 }}>
            <Text style={styles.headerTitle}>
              Community Offer / Coupon (Optional)
            </Text>
            <Text style={styles.headerSub}>
              {value.enabled
                ? `Active · ${value.title || "Set offer title"}`
                : value.title
                ? "Draft saved (currently disabled)"
                : "Informational perk · Minor edit (approval safe)"}
            </Text>
          </View>
        </View>
        <Ionicons
          name={expanded ? "chevron-up" : "chevron-down"}
          size={18}
          color={MCONNECT_COLORS.textMuted}
        />
      </Pressable>

      {expanded ? (
        <View style={styles.body}>
          <View style={styles.switchRow}>
            <Text style={styles.switchLabel}>Show offer publicly</Text>
            <Switch
              value={value.enabled}
              onValueChange={(enabled) => update({ enabled })}
            />
          </View>

          <View style={styles.noticeBox}>
            <Ionicons
              name="information-circle-outline"
              size={14}
              color="#92400E"
            />
            <Text style={styles.noticeText}>
              Enabled offers aur coupon codes public directory &amp; QR scan par
              sabhi visitors ko dikhenge (verified members tak restricted nahi
              hain). Disable karne par draft safe rahega par publicly hide ho
              jayega.
            </Text>
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>
              Offer Title {value.enabled ? "*" : "(2–80 chars)"}
            </Text>
            <TextInput
              placeholder="e.g. Free Consultation or Special Samaj Pricing"
              placeholderTextColor="#94A3B8"
              maxLength={80}
              value={value.title}
              onChangeText={(title) => update({ title })}
              style={styles.input}
            />
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Description (Optional, max 300)</Text>
            <TextInput
              placeholder="e.g. Walk-in inquiries par valid"
              placeholderTextColor="#94A3B8"
              multiline
              maxLength={300}
              value={value.description}
              onChangeText={(description) => update({ description })}
              style={[styles.input, { minHeight: 56, textAlignVertical: "top" }]}
            />
          </View>

          <View style={styles.row}>
            <View style={[styles.fieldGroup, { flex: 1 }]}>
              <Text style={styles.label}>Discount % (Optional)</Text>
              <TextInput
                placeholder="1–100"
                placeholderTextColor="#94A3B8"
                keyboardType="number-pad"
                maxLength={3}
                value={value.discountPercentText}
                onChangeText={(v) =>
                  update({ discountPercentText: v.replace(/[^\d]/g, "") })
                }
                style={styles.input}
              />
            </View>

            <View style={[styles.fieldGroup, { flex: 1.3 }]}>
              <Text style={styles.label}>Coupon Code (Optional)</Text>
              <TextInput
                placeholder="e.g. ABMM10"
                placeholderTextColor="#94A3B8"
                autoCapitalize="characters"
                maxLength={30}
                value={value.couponCode}
                onChangeText={(v) =>
                  update({ couponCode: normalizeCouponCode(v) })
                }
                style={styles.input}
              />
            </View>
          </View>
          <Text style={styles.helperText}>
            Percentage optional hai — text-only offers (jaise &quot;Free
            Consultation&quot;) bhi supported hain. Coupon format: 3–30 chars
            (A–Z, 0–9, - ya _).
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderWidth: 1,
    borderColor: MCONNECT_COLORS.goldBorder,
    borderRadius: 12,
    backgroundColor: "#FFFBEB",
    overflow: "hidden",
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 12,
    gap: 10,
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flex: 1,
  },
  headerTitle: {
    fontSize: 13,
    fontWeight: "800",
    color: MCONNECT_COLORS.navy,
  },
  headerSub: {
    fontSize: 11,
    color: "#78350F",
    marginTop: 1,
  },
  body: {
    paddingHorizontal: 12,
    paddingBottom: 12,
    paddingTop: 10,
    gap: 10,
    borderTopWidth: 1,
    borderTopColor: MCONNECT_COLORS.goldBorder,
    backgroundColor: MCONNECT_COLORS.white,
  },
  switchRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  switchLabel: {
    fontSize: 12.5,
    fontWeight: "700",
    color: MCONNECT_COLORS.text,
  },
  noticeBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 6,
    backgroundColor: "#FFFBEB",
    borderWidth: 1,
    borderColor: MCONNECT_COLORS.goldBorder,
    borderRadius: 8,
    padding: 8,
  },
  noticeText: {
    flex: 1,
    fontSize: 11,
    color: "#78350F",
    lineHeight: 15,
  },
  fieldGroup: {
    gap: 4,
  },
  label: {
    fontSize: 11.5,
    fontWeight: "700",
    color: "#334155",
  },
  input: {
    borderWidth: 1,
    borderColor: "#CBD5E1",
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 13,
    color: MCONNECT_COLORS.text,
    backgroundColor: "#F8FAFC",
  },
  row: {
    flexDirection: "row",
    gap: 8,
  },
  helperText: {
    fontSize: 10.5,
    color: MCONNECT_COLORS.textMuted,
    lineHeight: 14,
  },
});

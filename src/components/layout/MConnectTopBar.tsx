import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { MCONNECT_COLORS } from "@/constants/mconnect";
import { useMConnect } from "@/context/MConnectContext";

export default function MConnectTopBar() {
  const insets = useSafeAreaInsets();
  const {
    isAuthenticated,
    displayName,
    openAuthModal,
    openBusinessModal,
  } = useMConnect();

  return (
    <View style={[styles.wrapper, { paddingTop: Math.max(insets.top, 8) }]}>
      <View style={styles.container}>
        {/* Left Brand */}
        <Pressable
          onPress={() => router.push("/(tabs)")}
          style={styles.brandBtn}
        >
          <View style={styles.logoBadge}>
            <Text style={styles.logoText}>M</Text>
          </View>
          <Text style={styles.brandTitle}>MConnect</Text>
        </Pressable>

        {/* Right Controls */}
        <View style={styles.actionsRow}>
          <Pressable
            onPress={() => openAuthModal()}
            style={[
              styles.accountChip,
              isAuthenticated
                ? styles.accountChipMember
                : styles.accountChipGuest,
            ]}
          >
            <Ionicons
              name={isAuthenticated ? "person-circle" : "log-in-outline"}
              size={15}
              color={MCONNECT_COLORS.goldDark}
            />
            <Text numberOfLines={1} style={styles.accountTextMember}>
              {isAuthenticated ? displayName : "Login"}
            </Text>
          </Pressable>

          <Pressable
            onPress={() => openBusinessModal(null)}
            style={styles.registerBtn}
          >
            <Ionicons
              name="storefront-outline"
              size={14}
              color={MCONNECT_COLORS.navy}
            />
            <Text style={styles.registerText}>+ Shop</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    backgroundColor: MCONNECT_COLORS.white,
    borderBottomWidth: 1,
    borderBottomColor: MCONNECT_COLORS.border,
  },
  container: {
    height: 54,
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  brandBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  logoBadge: {
    width: 32,
    height: 32,
    borderRadius: 9,
    backgroundColor: MCONNECT_COLORS.gold,
    alignItems: "center",
    justifyContent: "center",
  },
  logoText: {
    fontSize: 18,
    fontWeight: "900",
    color: MCONNECT_COLORS.navy,
  },
  brandTitle: {
    fontSize: 17,
    fontWeight: "800",
    color: MCONNECT_COLORS.navy,
  },
  actionsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flexShrink: 1,
  },
  accountChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
    maxWidth: 145,
  },
  accountChipMember: {
    backgroundColor: "#FFFBEB",
    borderColor: MCONNECT_COLORS.goldBorder,
  },
  accountChipGuest: {
    backgroundColor: "#F8FAFC",
    borderColor: MCONNECT_COLORS.border,
  },
  accountTextMember: {
    fontSize: 12,
    fontWeight: "700",
    color: MCONNECT_COLORS.text,
  },
  registerBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: MCONNECT_COLORS.gold,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
  },
  registerText: {
    fontSize: 12,
    fontWeight: "800",
    color: MCONNECT_COLORS.navy,
  },
});

import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { MCONNECT_COLORS } from "@/constants/mconnect";

export default function AdminSettingsScreen() {
  const insets = useSafeAreaInsets();

  return (
    <View style={styles.screen}>
      <View
        style={[styles.headerBar, { paddingTop: Math.max(insets.top, 10) }]}
      >
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={20} color={MCONNECT_COLORS.text} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle}>Admin Portal</Text>
          <Text style={styles.headerSub}>Dedicated Web Dashboard</Text>
        </View>
      </View>

      <View style={styles.body}>
        <View style={styles.card}>
          <Ionicons
            name="shield-checkmark-outline"
            size={42}
            color={MCONNECT_COLORS.navy}
          />
          <Text style={styles.title}>Admin Controls Web Portal Par Hain</Text>
          <Text style={styles.sub}>
            Yeh mobile app sirf Samaj Members &amp; Business Owners ke liye hai.
            Directory approval, user moderation aur Admin settings alag Admin
            Web Portal se manage hote hain.
          </Text>
          <Pressable onPress={() => router.back()} style={styles.navyBtn}>
            <Text style={styles.navyText}>Go Back</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: MCONNECT_COLORS.surface },
  headerBar: {
    backgroundColor: MCONNECT_COLORS.white,
    borderBottomWidth: 1,
    borderBottomColor: MCONNECT_COLORS.border,
    paddingHorizontal: 14,
    paddingBottom: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: "#F8FAFC",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: MCONNECT_COLORS.border,
  },
  headerTitle: { fontSize: 17, fontWeight: "800", color: MCONNECT_COLORS.text },
  headerSub: { fontSize: 11.5, color: MCONNECT_COLORS.textMuted },
  body: { flex: 1, padding: 20, justifyContent: "center" },
  card: {
    backgroundColor: MCONNECT_COLORS.white,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: MCONNECT_COLORS.border,
    padding: 24,
    alignItems: "center",
    gap: 12,
  },
  title: {
    fontSize: 17,
    fontWeight: "900",
    color: MCONNECT_COLORS.text,
    textAlign: "center",
  },
  sub: {
    fontSize: 13,
    color: MCONNECT_COLORS.textMuted,
    textAlign: "center",
    lineHeight: 19,
  },
  navyBtn: {
    backgroundColor: MCONNECT_COLORS.navy,
    paddingHorizontal: 22,
    paddingVertical: 12,
    borderRadius: 10,
    marginTop: 4,
  },
  navyText: {
    fontSize: 13,
    fontWeight: "800",
    color: MCONNECT_COLORS.white,
  },
});

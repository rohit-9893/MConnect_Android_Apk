import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import React, { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import MConnectTopBar from "@/components/layout/MConnectTopBar";
import { MCONNECT_COLORS } from "@/constants/mconnect";
import { useMConnect } from "@/context/MConnectContext";

export default function PortalScreen() {
  const {
    isAuthenticated,
    authUser,
    ownProfile,
    displayName,
    myBusinesses,
    logout,
    openAuthModal,
    openProfileModal,
    openBusinessModal,
  } = useMConnect();

  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      await logout();
    } finally {
      setIsLoggingOut(false);
    }
  };

  return (
    <View style={styles.screen}>
      <MConnectTopBar />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Account Identity Card */}
        <View style={styles.profileCard}>
          <View style={styles.profileTop}>
            <View style={styles.avatarCircle}>
              <Ionicons
                name={isAuthenticated ? "person" : "log-in-outline"}
                size={24}
                color={MCONNECT_COLORS.navy}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.roleTag}>
                {isAuthenticated
                  ? "VERIFIED COMMUNITY MEMBER"
                  : "GUEST SESSION · LOGIN REQUIRED"}
              </Text>
              <Text style={styles.profileName}>
                {isAuthenticated ? displayName : "Welcome to MConnect"}
              </Text>
              <Text style={styles.profileMeta}>
                {isAuthenticated && authUser
                  ? `${authUser.email}${ownProfile?.kshetra ? ` · ${ownProfile.kshetra}` : ""}`
                  : "Apna card, profile & business manage karne ke liye login karein"}
              </Text>
            </View>
          </View>

          {isAuthenticated ? (
            <View style={styles.accountBtnsRow}>
              <Pressable
                onPress={() => openProfileModal(ownProfile)}
                style={styles.goldBtn}
              >
                <Ionicons
                  name={ownProfile ? "create-outline" : "person-add-outline"}
                  size={15}
                  color={MCONNECT_COLORS.navy}
                />
                <Text style={styles.goldBtnText}>
                  {ownProfile ? "Edit Profile" : "+ Create Profile"}
                </Text>
              </Pressable>

              <Pressable
                onPress={handleLogout}
                disabled={isLoggingOut}
                style={styles.logoutChip}
              >
                {isLoggingOut ? (
                  <ActivityIndicator size="small" color={MCONNECT_COLORS.white} />
                ) : (
                  <>
                    <Ionicons
                      name="log-out-outline"
                      size={15}
                      color={MCONNECT_COLORS.white}
                    />
                    <Text style={styles.logoutChipText}>Logout</Text>
                  </>
                )}
              </Pressable>
            </View>
          ) : (
            <Pressable
              onPress={() => openAuthModal()}
              style={styles.goldBtn}
            >
              <Ionicons name="mail-outline" size={16} color={MCONNECT_COLORS.navy} />
              <Text style={styles.goldBtnText}>
                Login / Register with Email OTP
              </Text>
            </Pressable>
          )}
        </View>

        {/* Quick Onboarding Actions */}
        <Text style={styles.sectionLabel}>QUICK ACTIONS</Text>
        <View style={styles.quickRow}>
          <Pressable
            onPress={() => openProfileModal(ownProfile)}
            style={[styles.quickCard, { backgroundColor: MCONNECT_COLORS.navy }]}
          >
            <Ionicons name="person-add" size={20} color={MCONNECT_COLORS.gold} />
            <Text style={[styles.quickTitle, { color: MCONNECT_COLORS.white }]}>
              {ownProfile ? "My Sadasya Profile" : "+ Join Directory"}
            </Text>
            <Text style={styles.quickSubDark}>
              {ownProfile
                ? `Status: ${(ownProfile.approvalStatus || "pending").toUpperCase()}`
                : "Add Sadasya Profile"}
            </Text>
          </Pressable>

          <Pressable
            onPress={() => openBusinessModal(null)}
            style={[styles.quickCard, { backgroundColor: MCONNECT_COLORS.gold }]}
          >
            <Ionicons name="storefront" size={20} color={MCONNECT_COLORS.navy} />
            <Text style={[styles.quickTitle, { color: MCONNECT_COLORS.navy }]}>
              + Register Shop
            </Text>
            <Text style={styles.quickSubLight}>Add Business &amp; Counter QR</Text>
          </Pressable>
        </View>

        {/* Management Menu */}
        <Text style={styles.sectionLabel}>MY ACCOUNT &amp; TOOLS</Text>
        <View style={styles.menuCard}>
          <MenuRow
            icon="business-outline"
            title="My Businesses"
            subtitle={
              isAuthenticated
                ? `${myBusinesses.length} registered business(es) · QR & Moderation`
                : "Login karke apni shops & Counter QR manage karein"
            }
            badge={myBusinesses.length > 0 ? String(myBusinesses.length) : undefined}
            onPress={() =>
              isAuthenticated
                ? router.push("/my-businesses")
                : openAuthModal("Apni businesses dekhne ke liye login karein.")
            }
          />
          <View style={styles.divider} />
          <MenuRow
            icon="qr-code-outline"
            title="Scan Business / Contact QR"
            subtitle="Live Camera scanner & Business QR verifier"
            onPress={() => router.push("/(tabs)/scanner")}
          />
          <View style={styles.divider} />
          <MenuRow
            icon="notifications-outline"
            title="Scan Alerts & Footfalls"
            subtitle="Shop QR analytics, footfalls & Email Alerts"
            onPress={() => router.push("/scan-alerts")}
          />
        </View>
      </ScrollView>
    </View>
  );
}

function MenuRow({
  icon,
  title,
  subtitle,
  badge,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  subtitle: string;
  badge?: string;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} style={styles.menuRow}>
      <View style={styles.menuIconBox}>
        <Ionicons name={icon} size={20} color={MCONNECT_COLORS.navy} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.menuTitle}>{title}</Text>
        <Text style={styles.menuSub}>{subtitle}</Text>
      </View>
      {badge ? (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{badge}</Text>
        </View>
      ) : null}
      <Ionicons name="chevron-forward" size={18} color="#94A3B8" />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: MCONNECT_COLORS.surface },
  scrollContent: { padding: 14, gap: 14, paddingBottom: 32 },
  profileCard: {
    backgroundColor: MCONNECT_COLORS.navy,
    borderRadius: 18,
    padding: 16,
    gap: 14,
  },
  profileTop: { flexDirection: "row", alignItems: "center", gap: 12 },
  avatarCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: MCONNECT_COLORS.gold,
    alignItems: "center",
    justifyContent: "center",
  },
  roleTag: {
    fontSize: 10,
    fontWeight: "800",
    color: MCONNECT_COLORS.gold,
    letterSpacing: 0.5,
  },
  profileName: {
    fontSize: 18,
    fontWeight: "900",
    color: MCONNECT_COLORS.white,
    marginTop: 2,
  },
  profileMeta: { fontSize: 12, color: "#CBD5E1", marginTop: 1 },
  accountBtnsRow: { flexDirection: "row", gap: 8 },
  goldBtn: {
    flex: 1.5,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: MCONNECT_COLORS.gold,
    paddingVertical: 11,
    borderRadius: 11,
  },
  goldBtnText: {
    fontSize: 13,
    fontWeight: "800",
    color: MCONNECT_COLORS.navy,
  },
  logoutChip: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    backgroundColor: "rgba(255,255,255,0.12)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.2)",
    paddingVertical: 11,
    borderRadius: 11,
  },
  logoutChipText: {
    fontSize: 12.5,
    fontWeight: "700",
    color: MCONNECT_COLORS.white,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: "800",
    color: "#64748B",
    letterSpacing: 0.6,
    marginTop: 2,
  },
  quickRow: { flexDirection: "row", gap: 10 },
  quickCard: {
    flex: 1,
    borderRadius: 16,
    padding: 14,
    gap: 6,
  },
  quickTitle: { fontSize: 14, fontWeight: "800", marginTop: 4 },
  quickSubDark: { fontSize: 11.5, color: "#CBD5E1" },
  quickSubLight: { fontSize: 11.5, color: "#1E293B" },
  menuCard: {
    backgroundColor: MCONNECT_COLORS.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: MCONNECT_COLORS.border,
    overflow: "hidden",
  },
  menuRow: {
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
    gap: 12,
  },
  menuIconBox: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: "#F1F5F9",
    alignItems: "center",
    justifyContent: "center",
  },
  menuTitle: { fontSize: 14, fontWeight: "800", color: MCONNECT_COLORS.text },
  menuSub: { fontSize: 11.5, color: MCONNECT_COLORS.textMuted, marginTop: 1 },
  badge: {
    backgroundColor: "#FEF3C7",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  badgeText: { fontSize: 11, fontWeight: "800", color: "#78350F" },
  divider: { height: 1, backgroundColor: "#F1F5F9" },
});

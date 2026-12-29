import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import React from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import MemberProfileForm from "@/components/forms/MemberProfileForm";
import { MCONNECT_COLORS } from "@/constants/mconnect";
import { useMConnect } from "@/context/MConnectContext";

export default function CompleteProfileScreen() {
  const insets = useSafeAreaInsets();
  const { ownProfile, authUser, enterGuestMode } = useMConnect();

  const handleFinish = () => {
    enterGuestMode();
    router.replace("/(tabs)");
  };

  return (
    <View style={styles.screen}>
      <View style={[styles.header, { paddingTop: insets.top + 14 }]}>
        <View style={styles.headerTopRow}>
          <View style={styles.badge}>
            <Ionicons
              name="person-add-outline"
              size={14}
              color={MCONNECT_COLORS.navy}
            />
            <Text style={styles.badgeText}>STEP 2 OF 2</Text>
          </View>
          <Pressable onPress={handleFinish} hitSlop={8}>
            <Text style={styles.skipText}>Skip for Now</Text>
          </Pressable>
        </View>
        <Text style={styles.headerTitle}>Complete Sadasya Profile</Text>
        <Text style={styles.headerSub}>
          {authUser?.email
            ? `Verified account: ${authUser.email}`
            : "Samaj directory aur Digital Card ke liye details bharein"}
        </Text>
      </View>

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          style={styles.body}
          contentContainerStyle={[
            styles.bodyContent,
            { paddingBottom: insets.bottom + 28 },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.card}>
            <MemberProfileForm
              targetMember={ownProfile}
              onSuccess={handleFinish}
              onCancel={handleFinish}
              cancelLabel="Skip for Now"
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: MCONNECT_COLORS.surface },
  flex: { flex: 1 },
  header: {
    backgroundColor: MCONNECT_COLORS.navy,
    paddingHorizontal: 18,
    paddingBottom: 18,
    gap: 6,
  },
  headerTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 4,
  },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: MCONNECT_COLORS.gold,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: "900",
    color: MCONNECT_COLORS.navy,
    letterSpacing: 0.5,
  },
  skipText: {
    fontSize: 13,
    fontWeight: "700",
    color: MCONNECT_COLORS.gold,
  },
  headerTitle: {
    fontSize: 21,
    fontWeight: "900",
    color: MCONNECT_COLORS.white,
  },
  headerSub: {
    fontSize: 12.5,
    color: "#CBD5E1",
  },
  body: { flex: 1 },
  bodyContent: { padding: 16 },
  card: {
    backgroundColor: MCONNECT_COLORS.white,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: MCONNECT_COLORS.border,
  },
});

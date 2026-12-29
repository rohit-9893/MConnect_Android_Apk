import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { MCONNECT_COLORS } from "@/constants/mconnect";
import { useMConnect } from "@/context/MConnectContext";

interface LoginAccountModalProps {
  visible: boolean;
  onClose: () => void;
}

export default function LoginAccountModal({
  visible,
  onClose,
}: LoginAccountModalProps) {
  const {
    isAuthenticated,
    authUser,
    ownProfile,
    displayName,
    apiBaseUrl,
    authPromptMessage,
    setAuthPromptMessage,
    sendOtp,
    verifyOtp,
    logout,
    openProfileModal,
  } = useMConnect();

  const [purpose, setPurpose] = useState<"login" | "registration">("login");
  const [email, setEmail] = useState("");
  const [mobile, setMobile] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const [isSending, setIsSending] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [infoMessage, setInfoMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!visible) return;
    setError("");
    setInfoMessage("");
    setOtpCode("");
    setOtpSent(false);
  }, [visible]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((prev) => prev - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const handleClose = () => {
    setAuthPromptMessage(null);
    onClose();
  };

  const handleSendOtp = async () => {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes("@")) {
      setError("Valid Email ID enter karein (Gmail OTP ke liye).");
      return;
    }

    setError("");
    setInfoMessage("");
    setIsSending(true);
    try {
      const res = await sendOtp(cleanEmail, purpose);
      setOtpSent(true);
      setCooldown(res.resendCooldownSeconds || 60);
      setInfoMessage(
        `6-digit verification code ${cleanEmail} par bhej diya gaya hai (valid for ${Math.round(
          (res.expiresInSeconds || 300) / 60
        )} min).`
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "OTP send karne me dikkat aayi."
      );
    } finally {
      setIsSending(false);
    }
  };

  const handleVerifyOtp = async () => {
    const cleanEmail = email.trim().toLowerCase();
    const cleanCode = otpCode.replace(/\D/g, "");
    if (cleanCode.length !== 6) {
      setError("6-digit Email OTP enter karein.");
      return;
    }

    setError("");
    setIsVerifying(true);
    try {
      const cleanMobile = mobile.replace(/\D/g, "").slice(-10);
      const result = await verifyOtp({
        email: cleanEmail,
        code: cleanCode,
        purpose,
        mobile:
          purpose === "registration" && cleanMobile.length === 10
            ? cleanMobile
            : undefined,
      });

      handleClose();
      if (!result.hasProfile) {
        openProfileModal(null);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "OTP verification fail hua."
      );
    } finally {
      setIsVerifying(false);
    }
  };

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      await logout();
      handleClose();
    } finally {
      setIsLoggingOut(false);
    }
  };

  const approvalBadgeColor =
    ownProfile?.approvalStatus === "approved"
      ? "#ECFDF5"
      : ownProfile?.approvalStatus === "rejected"
      ? "#FEF2F2"
      : "#FEF3C7";

  const approvalTextColor =
    ownProfile?.approvalStatus === "approved"
      ? "#059669"
      : ownProfile?.approvalStatus === "rejected"
      ? "#DC2626"
      : "#92400E";

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={handleClose}
    >
      <KeyboardAvoidingView
        style={styles.overlay}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <View style={styles.sheet}>
          <View style={styles.header}>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>
                {isAuthenticated
                  ? "My MConnect Account"
                  : "MConnect Email OTP Login"}
              </Text>
              <Text style={styles.subtitle}>
                {isAuthenticated
                  ? "Verified Samaj Member Session"
                  : "Gmail OTP se login ya naya account register karein"}
              </Text>
            </View>
            <Pressable onPress={handleClose} hitSlop={8}>
              <Ionicons name="close" size={22} color={MCONNECT_COLORS.text} />
            </Pressable>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.body}
          >
            {authPromptMessage ? (
              <View style={styles.promptBox}>
                <Ionicons
                  name="information-circle"
                  size={16}
                  color={MCONNECT_COLORS.navy}
                />
                <Text style={styles.promptText}>{authPromptMessage}</Text>
              </View>
            ) : null}

            {isAuthenticated && authUser ? (
              <View style={styles.accountWrap}>
                <View style={styles.sessionCard}>
                  <View style={styles.avatar}>
                    <Ionicons
                      name="person"
                      size={22}
                      color={MCONNECT_COLORS.navy}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.accountName}>{displayName}</Text>
                    <Text style={styles.accountEmail}>{authUser.email}</Text>
                    <Text style={styles.accountMeta}>
                      Role: {authUser.role.replace("_", " ")} · Status:{" "}
                      {authUser.status}
                    </Text>
                  </View>
                </View>

                {ownProfile ? (
                  <View
                    style={[
                      styles.statusCard,
                      { backgroundColor: approvalBadgeColor },
                    ]}
                  >
                    <Text
                      style={[styles.statusTitle, { color: approvalTextColor }]}
                    >
                      Directory Profile:{" "}
                      {(ownProfile.approvalStatus || "pending").toUpperCase()}
                    </Text>
                    <Text style={styles.statusSub}>
                      {ownProfile.approvalStatus === "approved"
                        ? "Aapka profile public Samaj Directory mein live hai."
                        : ownProfile.approvalStatus === "rejected"
                        ? ownProfile.rejectionReason ||
                          "Profile update karke dubara resubmit karein."
                        : "Admin verification pending — approve hote hi directory mein dikhega."}
                    </Text>
                  </View>
                ) : (
                  <View style={styles.incompleteCard}>
                    <Text style={styles.incompleteTitle}>
                      Sadasya Profile Incomplete
                    </Text>
                    <Text style={styles.incompleteSub}>
                      Directory card aur Business register karne ke liye apna
                      Member profile banayein.
                    </Text>
                  </View>
                )}

                <Pressable
                  onPress={() => {
                    handleClose();
                    openProfileModal(ownProfile);
                  }}
                  style={styles.primaryNavyBtn}
                >
                  <Ionicons
                    name={ownProfile ? "create-outline" : "person-add-outline"}
                    size={16}
                    color={MCONNECT_COLORS.white}
                  />
                  <Text style={styles.primaryNavyText}>
                    {ownProfile
                      ? "Edit My Sadasya Profile"
                      : "+ Create Sadasya Profile"}
                  </Text>
                </Pressable>

                <Pressable
                  onPress={handleLogout}
                  disabled={isLoggingOut}
                  style={styles.logoutBtn}
                >
                  {isLoggingOut ? (
                    <ActivityIndicator
                      size="small"
                      color={MCONNECT_COLORS.danger}
                    />
                  ) : (
                    <>
                      <Ionicons
                        name="log-out-outline"
                        size={16}
                        color={MCONNECT_COLORS.danger}
                      />
                      <Text style={styles.logoutText}>Logout</Text>
                    </>
                  )}
                </Pressable>
              </View>
            ) : (
              <View style={styles.authForm}>
                {/* Mode Toggle: Login vs Registration */}
                <View style={styles.modeSwitch}>
                  <Pressable
                    onPress={() => {
                      setPurpose("login");
                      setOtpSent(false);
                      setError("");
                      setInfoMessage("");
                    }}
                    style={[
                      styles.modeTab,
                      purpose === "login" && styles.modeTabActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.modeTabText,
                        purpose === "login" && styles.modeTabTextActive,
                      ]}
                    >
                      Existing Login
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => {
                      setPurpose("registration");
                      setOtpSent(false);
                      setError("");
                      setInfoMessage("");
                    }}
                    style={[
                      styles.modeTab,
                      purpose === "registration" && styles.modeTabActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.modeTabText,
                        purpose === "registration" && styles.modeTabTextActive,
                      ]}
                    >
                      New Registration
                    </Text>
                  </Pressable>
                </View>

                <Text style={styles.inputLabel}>Email Address *</Text>
                <TextInput
                  value={email}
                  onChangeText={(t) => {
                    setEmail(t);
                    setError("");
                  }}
                  placeholder="example@gmail.com"
                  placeholderTextColor="#94A3B8"
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  style={styles.input}
                />

                {purpose === "registration" ? (
                  <>
                    <Text style={styles.inputLabel}>
                      Mobile Number (Optional)
                    </Text>
                    <TextInput
                      value={mobile}
                      onChangeText={(t) => {
                        setMobile(t);
                        setError("");
                      }}
                      placeholder="10-digit Indian mobile"
                      placeholderTextColor="#94A3B8"
                      keyboardType="phone-pad"
                      maxLength={13}
                      style={styles.input}
                    />
                  </>
                ) : null}

                {error ? (
                  <View style={styles.errorBox}>
                    <Text style={styles.errorText}>{error}</Text>
                  </View>
                ) : null}

                {infoMessage ? (
                  <View style={styles.infoBox}>
                    <Text style={styles.infoText}>{infoMessage}</Text>
                  </View>
                ) : null}

                {!otpSent ? (
                  <Pressable
                    onPress={handleSendOtp}
                    disabled={isSending}
                    style={styles.primaryGoldBtn}
                  >
                    {isSending ? (
                      <ActivityIndicator
                        size="small"
                        color={MCONNECT_COLORS.navy}
                      />
                    ) : (
                      <Text style={styles.primaryGoldText}>
                        Send 6-Digit Email OTP
                      </Text>
                    )}
                  </Pressable>
                ) : (
                  <View style={styles.otpStage}>
                    <Text style={styles.inputLabel}>
                      Enter 6-Digit Email OTP *
                    </Text>
                    <TextInput
                      value={otpCode}
                      onChangeText={(t) => {
                        setOtpCode(t);
                        setError("");
                      }}
                      placeholder="6-digit code"
                      placeholderTextColor="#94A3B8"
                      keyboardType="number-pad"
                      maxLength={6}
                      style={styles.otpInput}
                    />

                    <Pressable
                      onPress={handleVerifyOtp}
                      disabled={isVerifying}
                      style={styles.primaryGoldBtn}
                    >
                      {isVerifying ? (
                        <ActivityIndicator
                          size="small"
                          color={MCONNECT_COLORS.navy}
                        />
                      ) : (
                        <Text style={styles.primaryGoldText}>
                          Verify OTP &amp; Continue
                        </Text>
                      )}
                    </Pressable>

                    <Pressable
                      onPress={handleSendOtp}
                      disabled={cooldown > 0 || isSending}
                      style={styles.resendBtn}
                    >
                      <Text style={styles.resendText}>
                        {cooldown > 0
                          ? `Resend OTP in ${cooldown}s`
                          : "Resend OTP"}
                      </Text>
                    </Pressable>
                  </View>
                )}
              </View>
            )}

            <Text style={styles.serverCaption}>Server: {apiBaseUrl}</Text>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.55)",
    justifyContent: "flex-end",
  },
  sheet: {
    backgroundColor: MCONNECT_COLORS.white,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    maxHeight: "88%",
  },
  header: {
    paddingHorizontal: 18,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#F1F5F9",
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  title: { fontSize: 17, fontWeight: "800", color: MCONNECT_COLORS.text },
  subtitle: { fontSize: 12, color: MCONNECT_COLORS.textMuted, marginTop: 2 },
  body: { padding: 16, gap: 12, paddingBottom: 28 },
  promptBox: {
    backgroundColor: "#EFF6FF",
    borderWidth: 1,
    borderColor: "#BFDBFE",
    borderRadius: 10,
    padding: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  promptText: {
    flex: 1,
    fontSize: 12,
    color: MCONNECT_COLORS.navy,
    fontWeight: "600",
  },
  accountWrap: { gap: 12 },
  sessionCard: {
    backgroundColor: MCONNECT_COLORS.navy,
    borderRadius: 14,
    padding: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: MCONNECT_COLORS.gold,
    alignItems: "center",
    justifyContent: "center",
  },
  accountName: {
    fontSize: 15,
    fontWeight: "800",
    color: MCONNECT_COLORS.white,
  },
  accountEmail: { fontSize: 12, color: MCONNECT_COLORS.gold, marginTop: 1 },
  accountMeta: {
    fontSize: 11,
    color: "#CBD5E1",
    marginTop: 2,
    textTransform: "capitalize",
  },
  statusCard: {
    borderRadius: 12,
    padding: 12,
    gap: 4,
  },
  statusTitle: { fontSize: 12.5, fontWeight: "800" },
  statusSub: { fontSize: 12, color: "#334155", lineHeight: 17 },
  incompleteCard: {
    backgroundColor: "#FFFBEB",
    borderWidth: 1,
    borderColor: "#FDE68A",
    borderRadius: 12,
    padding: 12,
    gap: 4,
  },
  incompleteTitle: { fontSize: 13, fontWeight: "800", color: "#92400E" },
  incompleteSub: { fontSize: 12, color: "#78350F" },
  primaryNavyBtn: {
    backgroundColor: MCONNECT_COLORS.navy,
    paddingVertical: 13,
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  primaryNavyText: {
    fontSize: 13.5,
    fontWeight: "800",
    color: MCONNECT_COLORS.white,
  },
  logoutBtn: {
    backgroundColor: MCONNECT_COLORS.dangerBg,
    borderWidth: 1,
    borderColor: MCONNECT_COLORS.dangerBorder,
    paddingVertical: 12,
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  logoutText: {
    fontSize: 13.5,
    fontWeight: "800",
    color: MCONNECT_COLORS.danger,
  },
  authForm: { gap: 10 },
  modeSwitch: {
    flexDirection: "row",
    backgroundColor: "#F1F5F9",
    borderRadius: 12,
    padding: 4,
    gap: 6,
  },
  modeTab: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 9,
    alignItems: "center",
  },
  modeTabActive: { backgroundColor: MCONNECT_COLORS.navy },
  modeTabText: {
    fontSize: 12.5,
    fontWeight: "700",
    color: MCONNECT_COLORS.textSecondary,
  },
  modeTabTextActive: { color: MCONNECT_COLORS.white },
  inputLabel: {
    fontSize: 12,
    fontWeight: "700",
    color: MCONNECT_COLORS.textSecondary,
    marginTop: 2,
  },
  input: {
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: MCONNECT_COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 13.5,
    color: MCONNECT_COLORS.text,
  },
  otpStage: { gap: 10, marginTop: 4 },
  otpInput: {
    backgroundColor: "#FFFBEB",
    borderWidth: 1.5,
    borderColor: MCONNECT_COLORS.gold,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 20,
    fontWeight: "800",
    letterSpacing: 8,
    textAlign: "center",
    color: MCONNECT_COLORS.text,
  },
  primaryGoldBtn: {
    backgroundColor: MCONNECT_COLORS.gold,
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryGoldText: {
    fontSize: 13.5,
    fontWeight: "800",
    color: MCONNECT_COLORS.navy,
  },
  resendBtn: { alignItems: "center", paddingVertical: 8 },
  resendText: {
    fontSize: 12.5,
    fontWeight: "700",
    color: MCONNECT_COLORS.blueInfo,
  },
  errorBox: {
    backgroundColor: MCONNECT_COLORS.dangerBg,
    borderWidth: 1,
    borderColor: MCONNECT_COLORS.dangerBorder,
    borderRadius: 10,
    padding: 10,
  },
  errorText: {
    fontSize: 12,
    color: MCONNECT_COLORS.danger,
    fontWeight: "600",
  },
  infoBox: {
    backgroundColor: MCONNECT_COLORS.whatsappBg,
    borderWidth: 1,
    borderColor: MCONNECT_COLORS.whatsappBorder,
    borderRadius: 10,
    padding: 10,
  },
  infoText: {
    fontSize: 12,
    color: MCONNECT_COLORS.whatsapp,
    fontWeight: "600",
  },
  serverCaption: {
    fontSize: 10.5,
    color: "#94A3B8",
    textAlign: "center",
    marginTop: 4,
  },
});

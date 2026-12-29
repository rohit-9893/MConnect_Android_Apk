import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import React, { type ComponentRef, useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Keyboard,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  FadeOutUp,
  LinearTransition,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { MCONNECT_COLORS } from "@/constants/mconnect";
import { useMConnect } from "@/context/MConnectContext";

interface EmailOtpAuthScreenProps {
  mode: "login" | "register";
}

const SMOOTH_EASING = Easing.out(Easing.cubic);

/** Shared smooth full-screen Email OTP auth UI for /(auth)/login and /(auth)/register. */
export default function EmailOtpAuthScreen({ mode }: EmailOtpAuthScreenProps) {
  const insets = useSafeAreaInsets();
  const rootRef = useRef<ComponentRef<typeof View> | null>(null);
  const anchorRef = useRef<ComponentRef<typeof View> | null>(null);
  const activeKeyboardScreenYRef = useRef<number | null>(null);

  const {
    authPromptMessage,
    setAuthPromptMessage,
    sendOtp,
    verifyOtp,
    enterGuestMode,
  } = useMConnect();

  const [activeMode, setActiveMode] = useState<"login" | "register">(mode);
  const isRegister = activeMode === "register";
  const purpose: "login" | "registration" = isRegister
    ? "registration"
    : "login";

  const [email, setEmail] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const [isSending, setIsSending] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [error, setError] = useState("");

  // UI-thread shared values for 60fps animations
  const keyboardLiftY = useSharedValue(0);
  const tabProgress = useSharedValue(mode === "register" ? 1 : 0);
  const modeTrackWidth = useSharedValue(0);

  const repositionAboveKeyboard = useCallback(
    (keyboardScreenY: number | null, durationMs = 240) => {
      if (!keyboardScreenY || keyboardScreenY <= 0) {
        keyboardLiftY.value = withTiming(0, {
          duration: durationMs,
          easing: SMOOTH_EASING,
        });
        return;
      }

      const rootNode = rootRef.current;
      const anchorNode = anchorRef.current;
      if (!rootNode || !anchorNode) return;

      // Measure un-translated anchor and container coordinates so native adjustResize/adjustPan never double-shifts.
      rootNode.measureInWindow((_rx, rootY, _rw, rootH) => {
        anchorNode.measureInWindow((_ax, anchorY, _aw, anchorH) => {
          if (rootH <= 0 || anchorH <= 0) return;
          const rootBottom = rootY + rootH;
          const effectiveKeyboardTop = Math.min(rootBottom, keyboardScreenY);
          const minSafeTop = insets.top + 12;
          const desiredBottom = effectiveKeyboardTop - 20;

          const maxNegativeLift = Math.min(0, minSafeTop - anchorY);
          const neededLift = Math.min(
            0,
            desiredBottom - (anchorY + anchorH)
          );
          const targetLift = Math.max(maxNegativeLift, neededLift);

          keyboardLiftY.value = withTiming(targetLift, {
            duration: durationMs,
            easing: SMOOTH_EASING,
          });
        });
      });
    },
    [insets.top, keyboardLiftY]
  );

  useEffect(() => {
    setActiveMode(mode);
    tabProgress.value = withTiming(mode === "register" ? 1 : 0, {
      duration: 240,
      easing: SMOOTH_EASING,
    });
  }, [mode, tabProgress]);

  useEffect(() => {
    const showEvent =
      Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvent =
      Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";

    const showSub = Keyboard.addListener(showEvent, (event) => {
      const kbY = event.endCoordinates?.screenY || 0;
      activeKeyboardScreenYRef.current = kbY > 0 ? kbY : null;
      repositionAboveKeyboard(activeKeyboardScreenYRef.current, 240);
    });

    const hideSub = Keyboard.addListener(hideEvent, () => {
      activeKeyboardScreenYRef.current = null;
      repositionAboveKeyboard(null, 220);
    });

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, [repositionAboveKeyboard]);

  // Re-check vertical clearance if card height changes while keyboard stays open
  useEffect(() => {
    if (!activeKeyboardScreenYRef.current) return undefined;
    const timer = setTimeout(() => {
      repositionAboveKeyboard(activeKeyboardScreenYRef.current, 220);
    }, 60);
    return () => clearTimeout(timer);
  }, [otpSent, error, activeMode, repositionAboveKeyboard]);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const timer = setTimeout(() => setCooldown((prev) => prev - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const switchMode = (nextMode: "login" | "register") => {
    if (activeMode === nextMode || isSending || isVerifying) return;
    setActiveMode(nextMode);
    tabProgress.value = withTiming(nextMode === "register" ? 1 : 0, {
      duration: 240,
      easing: SMOOTH_EASING,
    });
    setOtpSent(false);
    setOtpCode("");
    setCooldown(0);
    setError("");
  };

  const handleSendOtp = async () => {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes("@")) {
      setError("Valid Email ID enter karein.");
      return;
    }

    setError("");
    setIsSending(true);
    try {
      const res = await sendOtp(cleanEmail, purpose);
      setOtpSent(true);
      setCooldown(res.resendCooldownSeconds || 60);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "OTP send karne me error aayi."
      );
    } finally {
      setIsSending(false);
    }
  };

  const handleVerifyOtp = async () => {
    const cleanEmail = email.trim().toLowerCase();
    const cleanCode = otpCode.replace(/\D/g, "");
    if (cleanCode.length !== 6) {
      setError("Exact 6-digit Email OTP enter karein.");
      return;
    }

    setError("");
    setIsVerifying(true);
    try {
      const result = await verifyOtp({
        email: cleanEmail,
        code: cleanCode,
        purpose,
      });

      setAuthPromptMessage(null);
      if (isRegister || !result.hasProfile) {
        router.replace("/(auth)/complete-profile");
      } else {
        router.replace("/(tabs)");
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "OTP verification fail hua."
      );
    } finally {
      setIsVerifying(false);
    }
  };

  const handleGuestBrowse = () => {
    Keyboard.dismiss();
    setAuthPromptMessage(null);
    enterGuestMode();
    router.replace("/(tabs)");
  };

  const liftAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: keyboardLiftY.value }],
  }));

  const pillAnimatedStyle = useAnimatedStyle(() => {
    const pw = modeTrackWidth.value > 8 ? (modeTrackWidth.value - 8) / 2 : 0;
    return {
      width: pw,
      opacity: pw > 0 ? 1 : 0,
      transform: [{ translateX: tabProgress.value * pw }],
    };
  });

  const titleKey = otpSent ? "otp" : activeMode;

  return (
    <View
      ref={rootRef}
      collapsable={false}
      style={styles.screen}
      onLayout={() => {
        if (activeKeyboardScreenYRef.current) {
          repositionAboveKeyboard(activeKeyboardScreenYRef.current, 180);
        }
      }}
    >
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingTop: Math.max(insets.top + 12, 32),
            paddingBottom: Math.max(insets.bottom + 24, 28),
          },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View ref={anchorRef} collapsable={false}>
          <Animated.View style={[styles.centerBlock, liftAnimatedStyle]}>
            <View style={styles.brandHeader}>
              <View style={styles.logoBadge}>
                <Text style={styles.logoLetter}>M</Text>
              </View>
              <Text style={styles.eyebrow}>MAHESHWARI SAMAJ · INDORE</Text>
              <Animated.Text
                key={titleKey}
                entering={FadeIn.duration(200)}
                style={styles.heroTitle}
              >
                {otpSent
                  ? "Verify Email OTP"
                  : isRegister
                    ? "Create Account"
                    : "Welcome Back"}
              </Animated.Text>
            </View>

            <Animated.View
              layout={LinearTransition.duration(240).easing(SMOOTH_EASING)}
              style={styles.card}
            >
              {!otpSent ? (
                <View
                  style={styles.modeSwitch}
                  onLayout={(e) => {
                    modeTrackWidth.value = e.nativeEvent.layout.width;
                  }}
                >
                  <Animated.View
                    pointerEvents="none"
                    style={[styles.modeActivePill, pillAnimatedStyle]}
                  />
                  <Pressable
                    onPress={() => switchMode("login")}
                    disabled={isSending || isVerifying}
                    style={styles.modeTab}
                  >
                    <Text
                      style={[
                        styles.modeTabText,
                        !isRegister && styles.modeTabTextActive,
                      ]}
                    >
                      Login
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => switchMode("register")}
                    disabled={isSending || isVerifying}
                    style={styles.modeTab}
                  >
                    <Text
                      style={[
                        styles.modeTabText,
                        isRegister && styles.modeTabTextActive,
                      ]}
                    >
                      Register
                    </Text>
                  </Pressable>
                </View>
              ) : null}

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

              {error ? (
                <Animated.View
                  entering={FadeInDown.duration(180)}
                  style={styles.errorBox}
                >
                  <Text style={styles.errorText}>{error}</Text>
                </Animated.View>
              ) : null}

              {!otpSent ? (
                <Animated.View
                  key="email-step"
                  entering={FadeInDown.duration(220).easing(SMOOTH_EASING)}
                  exiting={FadeOutUp.duration(150)}
                  style={styles.stepStage}
                >
                  <View style={styles.fieldGroup}>
                    <Text style={styles.label}>Email Address</Text>
                    <View style={styles.inputRow}>
                      <Ionicons name="mail-outline" size={17} color="#64748B" />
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
                        returnKeyType="done"
                        onSubmitEditing={handleSendOtp}
                        style={styles.inputFlex}
                      />
                    </View>
                  </View>

                  <Pressable
                    onPress={handleSendOtp}
                    disabled={isSending}
                    style={({ pressed }) => [
                      styles.primaryGoldBtn,
                      pressed && styles.btnPressed,
                    ]}
                  >
                    {isSending ? (
                      <ActivityIndicator
                        size="small"
                        color={MCONNECT_COLORS.navy}
                      />
                    ) : (
                      <Text style={styles.primaryGoldText}>Send OTP</Text>
                    )}
                  </Pressable>
                </Animated.View>
              ) : (
                <Animated.View
                  key="otp-step"
                  entering={FadeInDown.duration(240).easing(SMOOTH_EASING)}
                  exiting={FadeOutUp.duration(150)}
                  style={styles.stepStage}
                >
                  <View style={styles.otpSentPill}>
                    <Ionicons
                      name="checkmark-circle"
                      size={17}
                      color={MCONNECT_COLORS.whatsapp}
                    />
                    <View style={styles.otpSentMeta}>
                      <Text style={styles.otpSentLabel}>
                        6-digit OTP sent to
                      </Text>
                      <Text numberOfLines={1} style={styles.otpSentEmail}>
                        {email.trim().toLowerCase()}
                      </Text>
                    </View>
                    <Pressable
                      onPress={() => {
                        setOtpSent(false);
                        setOtpCode("");
                        setError("");
                      }}
                      hitSlop={8}
                      style={({ pressed }) => pressed && styles.textBtnPressed}
                    >
                      <Text style={styles.changeEmailText}>Change</Text>
                    </Pressable>
                  </View>

                  <View style={styles.fieldGroup}>
                    <Text style={styles.label}>Enter 6-Digit OTP</Text>
                    <TextInput
                      value={otpCode}
                      onChangeText={(t) => {
                        setOtpCode(t.replace(/\D/g, ""));
                        setError("");
                      }}
                      placeholder="000000"
                      placeholderTextColor="#94A3B8"
                      keyboardType="number-pad"
                      maxLength={6}
                      autoFocus
                      textContentType="oneTimeCode"
                      returnKeyType="done"
                      onSubmitEditing={handleVerifyOtp}
                      style={styles.otpInput}
                    />
                  </View>

                  <Pressable
                    onPress={handleVerifyOtp}
                    disabled={isVerifying}
                    style={({ pressed }) => [
                      styles.primaryGoldBtn,
                      pressed && styles.btnPressed,
                    ]}
                  >
                    {isVerifying ? (
                      <ActivityIndicator
                        size="small"
                        color={MCONNECT_COLORS.navy}
                      />
                    ) : (
                      <Text style={styles.primaryGoldText}>
                        {isRegister ? "Verify & Continue" : "Verify & Login"}
                      </Text>
                    )}
                  </Pressable>

                  <View style={styles.otpFooterRow}>
                    <Text style={styles.otpValidityNote}>
                      Valid for 5–10 mins
                    </Text>
                    <Pressable
                      onPress={handleSendOtp}
                      disabled={cooldown > 0 || isSending}
                      hitSlop={8}
                      style={({ pressed }) => pressed && styles.textBtnPressed}
                    >
                      <Text
                        style={[
                          styles.resendText,
                          cooldown > 0 && { color: "#94A3B8" },
                        ]}
                      >
                        {cooldown > 0
                          ? `Resend in ${cooldown}s`
                          : "Resend OTP"}
                      </Text>
                    </Pressable>
                  </View>
                </Animated.View>
              )}
            </Animated.View>

            {!otpSent ? (
              <Pressable
                onPress={handleGuestBrowse}
                hitSlop={10}
                style={({ pressed }) => [
                  styles.guestLinkBtn,
                  pressed && styles.textBtnPressed,
                ]}
              >
                <Text style={styles.guestLinkText}>Continue as Guest</Text>
                <Ionicons name="arrow-forward" size={14} color="#CBD5E1" />
              </Pressable>
            ) : null}
          </Animated.View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: MCONNECT_COLORS.navy,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 20,
    justifyContent: "center",
  },
  centerBlock: {
    gap: 16,
  },
  brandHeader: {
    alignItems: "center",
    gap: 5,
  },
  logoBadge: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: MCONNECT_COLORS.gold,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 2,
  },
  logoLetter: {
    fontSize: 26,
    fontWeight: "900",
    color: MCONNECT_COLORS.navy,
  },
  eyebrow: {
    fontSize: 10.5,
    fontWeight: "800",
    color: MCONNECT_COLORS.gold,
    letterSpacing: 1,
  },
  heroTitle: {
    fontSize: 23,
    fontWeight: "900",
    color: MCONNECT_COLORS.white,
    textAlign: "center",
  },
  card: {
    backgroundColor: MCONNECT_COLORS.white,
    borderRadius: 22,
    padding: 16,
    gap: 13,
    overflow: "hidden",
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.2,
    shadowRadius: 16,
    elevation: 8,
  },
  modeSwitch: {
    position: "relative",
    flexDirection: "row",
    backgroundColor: "#F1F5F9",
    borderRadius: 12,
    padding: 4,
  },
  modeActivePill: {
    position: "absolute",
    top: 4,
    left: 4,
    bottom: 4,
    backgroundColor: MCONNECT_COLORS.navy,
    borderRadius: 9,
  },
  modeTab: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 9,
    alignItems: "center",
    zIndex: 1,
  },
  modeTabText: {
    fontSize: 13,
    fontWeight: "700",
    color: MCONNECT_COLORS.textSecondary,
  },
  modeTabTextActive: {
    color: MCONNECT_COLORS.gold,
  },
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
  stepStage: {
    gap: 12,
  },
  fieldGroup: {
    gap: 6,
  },
  label: {
    fontSize: 12,
    fontWeight: "700",
    color: MCONNECT_COLORS.textSecondary,
  },
  inputRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: MCONNECT_COLORS.border,
    borderRadius: 11,
    paddingHorizontal: 12,
  },
  inputFlex: {
    flex: 1,
    paddingVertical: 11,
    fontSize: 14,
    color: MCONNECT_COLORS.text,
  },
  primaryGoldBtn: {
    backgroundColor: MCONNECT_COLORS.gold,
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  btnPressed: {
    opacity: 0.88,
    transform: [{ scale: 0.985 }],
  },
  textBtnPressed: {
    opacity: 0.6,
  },
  primaryGoldText: {
    fontSize: 14.5,
    fontWeight: "800",
    color: MCONNECT_COLORS.navy,
  },
  otpSentPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    backgroundColor: MCONNECT_COLORS.whatsappBg,
    borderWidth: 1,
    borderColor: MCONNECT_COLORS.whatsappBorder,
    borderRadius: 11,
    paddingHorizontal: 11,
    paddingVertical: 9,
  },
  otpSentMeta: {
    flex: 1,
  },
  otpSentLabel: {
    fontSize: 11,
    color: MCONNECT_COLORS.whatsapp,
    fontWeight: "600",
  },
  otpSentEmail: {
    fontSize: 13,
    color: MCONNECT_COLORS.text,
    fontWeight: "700",
  },
  changeEmailText: {
    fontSize: 12.5,
    fontWeight: "800",
    color: MCONNECT_COLORS.navy,
  },
  otpInput: {
    backgroundColor: "#FFFBEB",
    borderWidth: 1.5,
    borderColor: MCONNECT_COLORS.gold,
    borderRadius: 12,
    minHeight: 52,
    paddingVertical: 10,
    paddingHorizontal: 12,
    fontSize: 22,
    fontWeight: "900",
    letterSpacing: 8,
    textAlign: "center",
    textAlignVertical: "center",
    includeFontPadding: false,
    color: MCONNECT_COLORS.text,
  },
  otpFooterRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  otpValidityNote: {
    fontSize: 11.5,
    color: MCONNECT_COLORS.textMuted,
  },
  resendText: {
    fontSize: 12.5,
    fontWeight: "700",
    color: MCONNECT_COLORS.blueInfo,
  },
  guestLinkBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 4,
  },
  guestLinkText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#CBD5E1",
  },
});

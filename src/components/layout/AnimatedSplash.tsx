import React, { useEffect, useRef, useState } from "react";
import { StyleSheet, Text, useWindowDimensions, View } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import Svg, {
  Circle,
  Defs,
  Ellipse,
  G,
  LinearGradient,
  Path,
  RadialGradient,
  Rect,
  Stop,
} from "react-native-svg";
import { MCONNECT_COLORS } from "@/constants/mconnect";

interface AnimatedSplashProps {
  isAppReady: boolean;
  onFinish: () => void;
}

const SPLASH_DEEP_NAVY = "#060F2B";
const MIN_SPLASH_MS = 2200;
const EXIT_FADE_MS = 420;
const DOT_ROWS = 6;
const DOT_COLS = 6;

/** Decorative dot matrix grid positioned in opposite corners of the splash backdrop. */
function DotGrid({ mirror = false }: { mirror?: boolean }) {
  const rows = Array.from({ length: DOT_ROWS }, (_, r) => r);
  const cols = Array.from({ length: DOT_COLS }, (_, c) => c);

  return (
    <View style={styles.dotGrid}>
      {rows.map((r) => (
        <View key={r} style={styles.dotRow}>
          {cols.map((c) => {
            const normX = mirror ? (DOT_COLS - 1 - c) / (DOT_COLS - 1) : c / (DOT_COLS - 1);
            const normY = mirror ? r / (DOT_ROWS - 1) : (DOT_ROWS - 1 - r) / (DOT_ROWS - 1);
            const opacity = Math.max(0.08, Math.min(0.62, normX * 0.36 + normY * 0.32));
            return (
              <View
                key={c}
                style={[
                  styles.dotItem,
                  { opacity },
                ]}
              />
            );
          })}
        </View>
      ))}
    </View>
  );
}

/** Smooth rotating gold loader arc shown above the status text. */
function GoldSpinner() {
  const rotation = useSharedValue(0);

  useEffect(() => {
    rotation.value = withRepeat(
      withTiming(360, { duration: 1100, easing: Easing.linear }),
      -1,
      false
    );
    return () => cancelAnimation(rotation);
  }, [rotation]);

  const spinStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${rotation.value}deg` }],
  }));

  return (
    <Animated.View style={[styles.spinnerWrap, spinStyle]}>
      <Svg width={34} height={34} viewBox="0 0 36 36">
        <Defs>
          <LinearGradient id="spinnerGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <Stop offset="0%" stopColor="#FDE047" stopOpacity="1" />
            <Stop offset="55%" stopColor={MCONNECT_COLORS.gold} stopOpacity="0.85" />
            <Stop offset="100%" stopColor={MCONNECT_COLORS.goldDark} stopOpacity="0.05" />
          </LinearGradient>
        </Defs>
        <Circle
          cx="18"
          cy="18"
          r="14"
          stroke="rgba(255,255,255,0.08)"
          strokeWidth="2.5"
          fill="none"
        />
        <Path
          d="M18 4 A14 14 0 1 1 5.2 23.6"
          stroke="url(#spinnerGrad)"
          strokeWidth="2.8"
          strokeLinecap="round"
          fill="none"
        />
      </Svg>
    </Animated.View>
  );
}

/** Fullscreen animated MConnect intro screen matching the community brand wave motif. */
export default function AnimatedSplash({
  isAppReady,
  onFinish,
}: AnimatedSplashProps) {
  const { width, height } = useWindowDimensions();
  const [minElapsed, setMinElapsed] = useState(false);
  const [isFadingOut, setIsFadingOut] = useState(false);
  const onFinishRef = useRef(onFinish);
  onFinishRef.current = onFinish;

  const containerOpacity = useSharedValue(1);
  const containerScale = useSharedValue(1);
  const contentOpacity = useSharedValue(0);
  const contentTranslateY = useSharedValue(12);
  const orbitPulse = useSharedValue(0.85);
  const orbitRotate = useSharedValue(-16);

  useEffect(() => {
    contentOpacity.value = withTiming(1, {
      duration: 550,
      easing: Easing.out(Easing.cubic),
    });
    contentTranslateY.value = withTiming(0, {
      duration: 600,
      easing: Easing.out(Easing.cubic),
    });
    orbitPulse.value = withRepeat(
      withTiming(1.15, { duration: 1300, easing: Easing.inOut(Easing.ease) }),
      -1,
      true
    );
    orbitRotate.value = withDelay(
      150,
      withRepeat(
        withTiming(-10, { duration: 2200, easing: Easing.inOut(Easing.sin) }),
        -1,
        true
      )
    );

    const timer = setTimeout(() => setMinElapsed(true), MIN_SPLASH_MS);
    return () => {
      clearTimeout(timer);
      cancelAnimation(orbitPulse);
      cancelAnimation(orbitRotate);
    };
  }, [contentOpacity, contentTranslateY, orbitPulse, orbitRotate]);

  useEffect(() => {
    if (!minElapsed || !isAppReady) return;
    setIsFadingOut(true);
  }, [minElapsed, isAppReady]);

  useEffect(() => {
    if (!isFadingOut) return;
    containerOpacity.value = withTiming(0, {
      duration: EXIT_FADE_MS,
      easing: Easing.out(Easing.cubic),
    });
    containerScale.value = withTiming(1.03, {
      duration: EXIT_FADE_MS,
      easing: Easing.out(Easing.cubic),
    });
    const doneTimer = setTimeout(() => onFinishRef.current(), EXIT_FADE_MS + 20);
    return () => clearTimeout(doneTimer);
  }, [isFadingOut, containerOpacity, containerScale]);

  const rootStyle = useAnimatedStyle(() => ({
    opacity: containerOpacity.value,
    transform: [{ scale: containerScale.value }],
  }));

  const heroContentStyle = useAnimatedStyle(() => ({
    opacity: contentOpacity.value,
    transform: [{ translateY: contentTranslateY.value }],
  }));

  const orbitStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${orbitRotate.value}deg` }],
  }));

  const glowStyle = useAnimatedStyle(() => ({
    opacity: orbitPulse.value * 0.45,
    transform: [{ scale: orbitPulse.value }],
  }));

  return (
    <Animated.View
      pointerEvents={isFadingOut ? "none" : "auto"}
      style={[styles.overlay, rootStyle]}
    >
      {/* Fullscreen SVG backdrop: radial navy depth + corner gold/navy waves */}
      <Svg
        width={width}
        height={height}
        viewBox="0 0 390 844"
        preserveAspectRatio="none"
        style={StyleSheet.absoluteFill}
      >
        <Defs>
          <RadialGradient id="bgGlow" cx="50%" cy="42%" r="60%">
            <Stop offset="0%" stopColor="#142763" stopOpacity="1" />
            <Stop offset="55%" stopColor="#0A163D" stopOpacity="1" />
            <Stop offset="100%" stopColor={SPLASH_DEEP_NAVY} stopOpacity="1" />
          </RadialGradient>
          <LinearGradient id="goldWaveTop" x1="0%" y1="0%" x2="100%" y2="100%">
            <Stop offset="0%" stopColor="#FDE047" />
            <Stop offset="55%" stopColor={MCONNECT_COLORS.gold} />
            <Stop offset="100%" stopColor="#B45309" />
          </LinearGradient>
          <LinearGradient id="goldWaveBottom" x1="0%" y1="100%" x2="100%" y2="0%">
            <Stop offset="0%" stopColor="#B45309" />
            <Stop offset="50%" stopColor={MCONNECT_COLORS.gold} />
            <Stop offset="100%" stopColor="#FDE047" />
          </LinearGradient>
        </Defs>

        <Rect x="0" y="0" width="390" height="844" fill="url(#bgGlow)" />

        {/* Top-left layered navy + gold wave */}
        <Path
          d="M0 0 L248 0 C188 106 104 202 0 278 Z"
          fill="#0F2159"
          opacity="0.76"
        />
        <Path
          d="M0 0 L124 0 C90 66 48 124 0 174 Z"
          fill="url(#goldWaveTop)"
        />
        <Path
          d="M0 0 L86 0 C58 48 30 92 0 130 Z"
          fill="#FDE047"
          opacity="0.32"
        />

        {/* Bottom-right layered navy + gold wave */}
        <Path
          d="M390 844 L110 844 C195 765 298 665 390 520 Z"
          fill="#0F2159"
          opacity="0.82"
        />
        <Path
          d="M390 844 L152 844 C248 790 330 708 390 595 Z"
          fill="url(#goldWaveBottom)"
        />
        <Path
          d="M390 844 L235 844 C308 795 358 725 390 660 Z"
          fill="#CA8A04"
          opacity="0.38"
        />
      </Svg>

      {/* Corner dot matrix grids */}
      <View style={styles.topRightDots}>
        <DotGrid />
      </View>
      <View style={styles.bottomLeftDots}>
        <DotGrid mirror />
      </View>

      {/* Center brand hero */}
      <Animated.View style={[styles.centerWrap, heroContentStyle]}>
        <View style={styles.emblemArea}>
          <Animated.View style={[styles.centerGlow, glowStyle]} />

          {/* Tilted elliptical gold orbit ring + two glowing star nodes */}
          <Animated.View style={[styles.orbitWrap, orbitStyle]} pointerEvents="none">
            <Svg width={240} height={150} viewBox="0 0 240 150">
              <Defs>
                <LinearGradient id="orbitStroke" x1="0%" y1="0%" x2="100%" y2="100%">
                  <Stop offset="0%" stopColor="#FDE047" stopOpacity="0.95" />
                  <Stop offset="50%" stopColor={MCONNECT_COLORS.gold} stopOpacity="0.55" />
                  <Stop offset="100%" stopColor="#FDE047" stopOpacity="0.95" />
                </LinearGradient>
              </Defs>
              <Ellipse
                cx="120"
                cy="75"
                rx="108"
                ry="44"
                stroke="url(#orbitStroke)"
                strokeWidth="1.5"
                fill="none"
              />
              {/* Left glowing orbital node */}
              <Circle cx="16" cy="86" r="8" fill="#FDE047" opacity="0.22" />
              <Circle cx="16" cy="86" r="3.4" fill="#FEF08A" />
              {/* Right glowing orbital node */}
              <Circle cx="222" cy="60" r="8.5" fill="#FDE047" opacity="0.25" />
              <Circle cx="222" cy="60" r="3.8" fill="#FEF08A" />
            </Svg>
          </Animated.View>

          {/* Center rounded Gold M badge */}
          <View style={styles.logoBadge}>
            <Text style={styles.logoLetter}>M</Text>
          </View>
        </View>

        {/* MConnect wordmark */}
        <Text style={styles.brandWordmark}>
          <Text style={styles.brandWordmarkGold}>M</Text>
          <Text style={styles.brandWordmarkWhite}>Connect</Text>
        </Text>

        {/* Card & Communication divider row */}
        <View style={styles.dividerRow}>
          <View style={styles.goldLine} />
          <Text style={styles.taglineText}>Card &amp; Communication</Text>
          <View style={styles.goldLine} />
        </View>

        {/* Samaj 3-member emblem inside gold arch */}
        <View style={styles.samajBlock}>
          <Svg width={94} height={54} viewBox="0 0 94 54">
            <Defs>
              <LinearGradient id="archGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                <Stop offset="0%" stopColor={MCONNECT_COLORS.gold} stopOpacity="0.15" />
                <Stop offset="50%" stopColor="#FDE047" stopOpacity="0.95" />
                <Stop offset="100%" stopColor={MCONNECT_COLORS.gold} stopOpacity="0.15" />
              </LinearGradient>
            </Defs>
            <Path
              d="M12 34 A36 32 0 0 1 82 34"
              stroke="url(#archGrad)"
              strokeWidth="1.8"
              fill="none"
            />
            <G opacity="0.88">
              {/* Left member */}
              <Circle cx="29" cy="28" r="5" fill="#CBD5E1" />
              <Path d="M20 45 C20 38 38 38 38 45 Z" fill="#CBD5E1" />
              {/* Right member */}
              <Circle cx="65" cy="28" r="5" fill="#CBD5E1" />
              <Path d="M56 45 C56 38 74 38 74 45 Z" fill="#CBD5E1" />
            </G>
            {/* Center featured member */}
            <Circle cx="47" cy="24" r="6.8" fill="#FFFFFF" />
            <Path d="M34 46 C34 36 60 36 60 46 Z" fill="#FFFFFF" />
          </Svg>

          <Text style={styles.samajTitle}>All India Maheshwari Samaj</Text>

          <View style={styles.kshetraRow}>
            <View style={styles.shortGoldLine} />
            <Text style={styles.samajSubtitle}>Indore Directory</Text>
            <View style={styles.shortGoldLine} />
          </View>
        </View>
      </Animated.View>

      {/* Bottom progress ring + status text */}
      <View style={styles.footerWrap}>
        <GoldSpinner />
        <Text style={styles.loadingText}>Connecting Community...</Text>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: SPLASH_DEEP_NAVY,
    zIndex: 999,
    elevation: 999,
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 56,
  },
  topRightDots: {
    position: "absolute",
    top: 46,
    right: 22,
  },
  bottomLeftDots: {
    position: "absolute",
    bottom: 72,
    left: 22,
  },
  dotGrid: {
    gap: 8,
  },
  dotRow: {
    flexDirection: "row",
    gap: 8,
  },
  dotItem: {
    width: 3.5,
    height: 3.5,
    borderRadius: 2,
    backgroundColor: MCONNECT_COLORS.gold,
  },
  centerWrap: {
    flex: 1,
    width: "100%",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 28,
    paddingTop: 24,
  },
  emblemArea: {
    width: 240,
    height: 150,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },
  centerGlow: {
    position: "absolute",
    width: 146,
    height: 146,
    borderRadius: 73,
    backgroundColor: "rgba(245, 184, 0, 0.22)",
  },
  orbitWrap: {
    position: "absolute",
    width: 240,
    height: 150,
    alignItems: "center",
    justifyContent: "center",
  },
  logoBadge: {
    width: 94,
    height: 94,
    borderRadius: 24,
    backgroundColor: MCONNECT_COLORS.gold,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1.5,
    borderColor: "#FDE047",
    shadowColor: MCONNECT_COLORS.gold,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.45,
    shadowRadius: 18,
    elevation: 12,
  },
  logoLetter: {
    fontSize: 54,
    fontWeight: "900",
    color: MCONNECT_COLORS.navy,
    includeFontPadding: false,
  },
  brandWordmark: {
    fontSize: 40,
    fontWeight: "800",
    letterSpacing: -0.6,
    marginBottom: 10,
  },
  brandWordmarkGold: {
    color: MCONNECT_COLORS.gold,
  },
  brandWordmarkWhite: {
    color: MCONNECT_COLORS.white,
  },
  dividerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 38,
  },
  goldLine: {
    width: 48,
    height: 1,
    backgroundColor: "rgba(245, 184, 0, 0.55)",
  },
  taglineText: {
    color: "#E2E8F0",
    fontSize: 15,
    fontWeight: "500",
    letterSpacing: 0.3,
  },
  samajBlock: {
    alignItems: "center",
  },
  samajTitle: {
    color: MCONNECT_COLORS.white,
    fontSize: 16,
    fontWeight: "600",
    marginTop: 6,
    marginBottom: 8,
    letterSpacing: 0.2,
  },
  kshetraRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  shortGoldLine: {
    width: 34,
    height: 1,
    backgroundColor: "rgba(245, 184, 0, 0.5)",
  },
  samajSubtitle: {
    color: MCONNECT_COLORS.gold,
    fontSize: 15,
    fontWeight: "700",
    letterSpacing: 0.3,
  },
  footerWrap: {
    alignItems: "center",
    gap: 10,
    marginBottom: 14,
  },
  spinnerWrap: {
    width: 34,
    height: 34,
    alignItems: "center",
    justifyContent: "center",
  },
  loadingText: {
    color: "#94A3B8",
    fontSize: 13,
    fontWeight: "500",
    letterSpacing: 0.3,
  },
});

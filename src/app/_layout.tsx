import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import {
  Stack,
  useRootNavigationState,
  useRouter,
  useSegments,
} from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import AnimatedSplash from "@/components/layout/AnimatedSplash";
import GlobalModals from "@/components/layout/GlobalModals";
import { MConnectProvider, useMConnect } from "@/context/MConnectContext";

SplashScreen.preventAutoHideAsync().catch(() => {});

function AppShell() {
  const { isHydrated, isAuthenticated, hasSkippedAuthGate } = useMConnect();
  const [showSplash, setShowSplash] = useState(true);
  const segments = useSegments();
  const router = useRouter();
  const navigationState = useRootNavigationState();

  useEffect(() => {
    SplashScreen.hideAsync().catch(() => {});
  }, []);

  useEffect(() => {
    if (!navigationState?.key || !isHydrated) return;
    const inAuthGroup = segments[0] === "(auth)";
    if (!isAuthenticated && !hasSkippedAuthGate && !inAuthGroup) {
      router.replace("/(auth)/login");
    }
  }, [
    navigationState?.key,
    isHydrated,
    isAuthenticated,
    hasSkippedAuthGate,
    segments,
    router,
  ]);

  return (
    <View style={styles.root}>
      <StatusBar
        style={showSplash || segments[0] === "(auth)" ? "light" : "dark"}
      />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="(auth)" />
        <Stack.Screen name="my-businesses" />
        <Stack.Screen name="scan-alerts" />
        <Stack.Screen name="admin-settings" />
      </Stack>
      <GlobalModals />
      {showSplash ? (
        <AnimatedSplash
          isAppReady={isHydrated}
          onFinish={() => setShowSplash(false)}
        />
      ) : null}
    </View>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <MConnectProvider>
        <AppShell />
      </MConnectProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
});

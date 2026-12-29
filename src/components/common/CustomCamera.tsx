import { Ionicons } from "@expo/vector-icons";
import {
  type BarcodeScanningResult,
  CameraView,
  useCameraPermissions,
} from "expo-camera";
import React, { type ComponentRef, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Linking,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { MCONNECT_COLORS } from "@/constants/mconnect";

export type CameraFacing = "back" | "front";
export type CustomCameraMode = "photo" | "qr";

export interface CustomCameraProps {
  onCapture?: (uri: string) => void;
  onClose: () => void;
  initialFacing?: CameraFacing;
  mode?: CustomCameraMode;
  onBarcodeScanned?: (result: BarcodeScanningResult) => void;
  secondaryActionLabel?: string;
  onSecondaryAction?: () => void;
}

/**
 * Unified full-screen Expo Camera component powering both photo capture
 * (`takePictureAsync`) and live QR barcode scanning across MConnect.
 */
export default function CustomCamera({
  onCapture,
  onClose,
  initialFacing = "back",
  mode = "photo",
  onBarcodeScanned,
  secondaryActionLabel,
  onSecondaryAction,
}: CustomCameraProps) {
  const insets = useSafeAreaInsets();
  const cameraRef = useRef<ComponentRef<typeof CameraView> | null>(null);
  const autoRequestedRef = useRef(false);
  const isCapturingRef = useRef(false);

  const [permission, requestPermission] = useCameraPermissions();
  const [facing, setFacing] = useState<CameraFacing>(initialFacing);
  const [torchOn, setTorchOn] = useState(false);
  const [isCapturing, setIsCapturing] = useState(false);

  useEffect(() => {
    setFacing(initialFacing);
  }, [initialFacing]);

  useEffect(() => {
    if (!permission) return;
    if (
      !permission.granted &&
      permission.canAskAgain &&
      !autoRequestedRef.current
    ) {
      autoRequestedRef.current = true;
      void requestPermission();
    }
  }, [permission, requestPermission]);

  const handleGrantPermission = async () => {
    if (permission && !permission.canAskAgain) {
      await Linking.openSettings().catch(() => {});
      return;
    }
    const result = await requestPermission();
    if (!result.granted && !result.canAskAgain) {
      Alert.alert(
        "Camera Permission Denied",
        "Device settings mein jaakar MConnect ke liye Camera access enable karein.",
        [
          { text: "Cancel", style: "cancel" },
          { text: "Open Settings", onPress: () => void Linking.openSettings() },
        ]
      );
    }
  };

  const handleFlipCamera = () => {
    if (isCapturingRef.current) return;
    setFacing((prev) => {
      const next = prev === "back" ? "front" : "back";
      if (next === "front") setTorchOn(false);
      return next;
    });
  };

  const handleCapture = async () => {
    if (mode !== "photo" || isCapturingRef.current || !cameraRef.current) return;
    isCapturingRef.current = true;
    setIsCapturing(true);

    try {
      const photo = await cameraRef.current.takePictureAsync({
        quality: 0.8,
        base64: false,
      });

      if (!photo?.uri) {
        Alert.alert(
          "Capture Failed",
          "Photo capture nahi ho paayi. Please dubara try karein."
        );
        return;
      }

      onCapture?.(photo.uri);
    } catch (err) {
      Alert.alert(
        "Camera Error",
        err instanceof Error
          ? err.message
          : "Photo capture karne mein error aayi."
      );
    } finally {
      isCapturingRef.current = false;
      setIsCapturing(false);
    }
  };

  if (!permission) {
    return (
      <View style={styles.stateContainer}>
        <Pressable
          onPress={onClose}
          hitSlop={10}
          style={[
            styles.topIconBtn,
            styles.topCloseFloating,
            { top: Math.max(insets.top + 12, 20) },
          ]}
        >
          <Ionicons name="close" size={24} color={MCONNECT_COLORS.white} />
        </Pressable>
        <ActivityIndicator size="large" color={MCONNECT_COLORS.gold} />
        <Text style={styles.loadingText}>Checking camera permission...</Text>
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <View style={styles.stateContainer}>
        <Pressable
          onPress={onClose}
          hitSlop={10}
          style={[
            styles.topIconBtn,
            styles.topCloseFloating,
            { top: Math.max(insets.top + 12, 20) },
          ]}
        >
          <Ionicons name="close" size={24} color={MCONNECT_COLORS.white} />
        </Pressable>

        <View style={styles.permCard}>
          <View style={styles.permIconCircle}>
            <Ionicons
              name="camera-outline"
              size={34}
              color={MCONNECT_COLORS.navy}
            />
          </View>
          <Text style={styles.permTitle}>Camera permission required</Text>
          <Text style={styles.permSub}>
            {mode === "qr"
              ? "Shop Counter QR aur Member Card QR scan karne ke liye MConnect ko camera access ki zaroorat hai."
              : "Photo capture karne ke liye MConnect ko aapke device ke camera access ki zaroorat hai."}
          </Text>
          <Pressable
            onPress={handleGrantPermission}
            style={({ pressed }) => [
              styles.grantBtn,
              pressed && styles.btnPressed,
            ]}
          >
            <Text style={styles.grantBtnText}>
              {permission.canAskAgain ? "Grant Permission" : "Open Settings"}
            </Text>
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <CameraView
        ref={cameraRef}
        style={styles.camera}
        facing={facing}
        enableTorch={facing === "back" && torchOn}
        barcodeScannerSettings={
          mode === "qr" ? { barcodeTypes: ["qr"] } : undefined
        }
        onBarcodeScanned={mode === "qr" ? onBarcodeScanned : undefined}
      />

      {mode === "qr" ? (
        <View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, styles.qrOverlayFrame]}
        >
          <View style={styles.scanTarget} />
          <Text style={styles.qrHintPill}>
            QR Code ko golden box ke andar rakhein
          </Text>
        </View>
      ) : null}

      {/* Top Controls Overlay */}
      <View
        pointerEvents="box-none"
        style={[
          styles.topControls,
          { top: Math.max(insets.top + 12, 20) },
        ]}
      >
        <Pressable
          onPress={onClose}
          disabled={isCapturing}
          hitSlop={10}
          accessibilityLabel="Close camera"
          style={({ pressed }) => [
            styles.topIconBtn,
            pressed && styles.btnPressed,
          ]}
        >
          <Ionicons name="close" size={24} color={MCONNECT_COLORS.white} />
        </Pressable>

        <View style={styles.topRightRow}>
          {facing === "back" ? (
            <Pressable
              onPress={() => setTorchOn((prev) => !prev)}
              disabled={isCapturing}
              hitSlop={10}
              accessibilityLabel="Toggle flash"
              style={({ pressed }) => [
                styles.topIconBtn,
                torchOn && styles.flashActiveBtn,
                pressed && styles.btnPressed,
              ]}
            >
              <Ionicons
                name={torchOn ? "flash" : "flash-outline"}
                size={20}
                color={
                  torchOn ? MCONNECT_COLORS.navy : MCONNECT_COLORS.white
                }
              />
            </Pressable>
          ) : null}

          <Pressable
            onPress={handleFlipCamera}
            disabled={isCapturing}
            hitSlop={10}
            accessibilityLabel="Flip camera"
            style={({ pressed }) => [
              styles.flipBtn,
              pressed && styles.btnPressed,
            ]}
          >
            <Ionicons
              name="camera-reverse-outline"
              size={22}
              color={MCONNECT_COLORS.white}
            />
            <Text style={styles.flipText}>
              {facing === "back" ? "Front" : "Back"}
            </Text>
          </Pressable>
        </View>
      </View>

      {/* Bottom Action Overlay */}
      <View
        pointerEvents="box-none"
        style={[
          styles.bottomControls,
          { bottom: Math.max(insets.bottom + 24, 32) },
        ]}
      >
        {mode === "photo" ? (
          <Pressable
            onPress={handleCapture}
            disabled={isCapturing}
            accessibilityLabel="Take photo"
            style={({ pressed }) => [
              styles.shutterOuter,
              pressed && styles.shutterPressed,
              isCapturing && styles.shutterDisabled,
            ]}
          >
            {isCapturing ? (
              <ActivityIndicator size="small" color={MCONNECT_COLORS.navy} />
            ) : (
              <View style={styles.shutterInner} />
            )}
          </Pressable>
        ) : secondaryActionLabel && onSecondaryAction ? (
          <Pressable
            onPress={onSecondaryAction}
            hitSlop={8}
            style={({ pressed }) => [
              styles.secondaryActionBtn,
              pressed && styles.btnPressed,
            ]}
          >
            <Ionicons
              name="link-outline"
              size={15}
              color={MCONNECT_COLORS.navy}
            />
            <Text style={styles.secondaryActionText}>
              {secondaryActionLabel}
            </Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#000000",
  },
  camera: {
    flex: 1,
  },
  qrOverlayFrame: {
    alignItems: "center",
    justifyContent: "center",
    gap: 16,
  },
  scanTarget: {
    width: 230,
    height: 230,
    borderRadius: 22,
    borderWidth: 3,
    borderColor: MCONNECT_COLORS.gold,
    backgroundColor: "rgba(11, 21, 54, 0.1)",
  },
  qrHintPill: {
    backgroundColor: "rgba(2, 6, 23, 0.78)",
    color: MCONNECT_COLORS.white,
    fontSize: 12.5,
    fontWeight: "700",
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
  },
  stateContainer: {
    flex: 1,
    backgroundColor: MCONNECT_COLORS.navy,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    gap: 14,
  },
  loadingText: {
    fontSize: 14,
    fontWeight: "600",
    color: MCONNECT_COLORS.white,
  },
  topCloseFloating: {
    position: "absolute",
    left: 16,
  },
  permCard: {
    width: "100%",
    maxWidth: 340,
    backgroundColor: MCONNECT_COLORS.white,
    borderRadius: 20,
    padding: 22,
    alignItems: "center",
    gap: 10,
  },
  permIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: MCONNECT_COLORS.gold,
    alignItems: "center",
    justifyContent: "center",
  },
  permTitle: {
    fontSize: 17,
    fontWeight: "900",
    color: MCONNECT_COLORS.text,
    textAlign: "center",
  },
  permSub: {
    fontSize: 13,
    color: MCONNECT_COLORS.textMuted,
    textAlign: "center",
    lineHeight: 19,
  },
  grantBtn: {
    marginTop: 6,
    backgroundColor: MCONNECT_COLORS.navy,
    paddingHorizontal: 22,
    paddingVertical: 12,
    borderRadius: 11,
  },
  grantBtnText: {
    fontSize: 13.5,
    fontWeight: "800",
    color: MCONNECT_COLORS.white,
  },
  topControls: {
    position: "absolute",
    left: 16,
    right: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  topRightRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  topIconBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "rgba(0, 0, 0, 0.55)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.2)",
    alignItems: "center",
    justifyContent: "center",
  },
  flashActiveBtn: {
    backgroundColor: MCONNECT_COLORS.gold,
    borderColor: MCONNECT_COLORS.gold,
  },
  flipBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    height: 44,
    paddingHorizontal: 14,
    borderRadius: 22,
    backgroundColor: "rgba(0, 0, 0, 0.55)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.2)",
  },
  flipText: {
    fontSize: 12.5,
    fontWeight: "700",
    color: MCONNECT_COLORS.white,
  },
  bottomControls: {
    position: "absolute",
    left: 0,
    right: 0,
    alignItems: "center",
    justifyContent: "center",
  },
  shutterOuter: {
    width: 78,
    height: 78,
    borderRadius: 39,
    borderWidth: 4,
    borderColor: MCONNECT_COLORS.white,
    backgroundColor: "rgba(255, 255, 255, 0.2)",
    alignItems: "center",
    justifyContent: "center",
  },
  shutterInner: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: MCONNECT_COLORS.white,
  },
  shutterPressed: {
    transform: [{ scale: 0.94 }],
  },
  shutterDisabled: {
    opacity: 0.7,
    backgroundColor: MCONNECT_COLORS.white,
  },
  secondaryActionBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: MCONNECT_COLORS.gold,
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 999,
  },
  secondaryActionText: {
    fontSize: 13,
    fontWeight: "800",
    color: MCONNECT_COLORS.navy,
  },
  btnPressed: {
    opacity: 0.75,
  },
});

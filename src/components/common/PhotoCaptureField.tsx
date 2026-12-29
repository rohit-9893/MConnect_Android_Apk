import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import React, { useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { MCONNECT_COLORS } from "@/constants/mconnect";
import type { CameraFacing } from "./CustomCamera";
import CustomCameraModal from "./CustomCameraModal";

export function isRemoteHttpUrl(value: string): boolean {
  return /^https?:\/\/.+/i.test(String(value || "").trim());
}

interface PhotoCaptureFieldProps {
  label: string;
  placeholder: string;
  remoteUrl: string;
  capturedUri: string;
  initialFacing?: CameraFacing;
  onChangeRemoteUrl: (value: string) => void;
  onChangeCapturedUri: (uri: string) => void;
}

/**
 * Shared form photo control combining a remote HTTPS URL field with an in-app
 * CustomCamera modal capture and captured local URI/thumbnail preview.
 */
export default function PhotoCaptureField({
  label,
  placeholder,
  remoteUrl,
  capturedUri,
  initialFacing = "back",
  onChangeRemoteUrl,
  onChangeCapturedUri,
}: PhotoCaptureFieldProps) {
  const [cameraOpen, setCameraOpen] = useState(false);

  const previewUri = capturedUri || (isRemoteHttpUrl(remoteUrl) ? remoteUrl.trim() : "");

  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>{label}</Text>

      <TextInput
        value={remoteUrl}
        onChangeText={onChangeRemoteUrl}
        placeholder={placeholder}
        placeholderTextColor="#94A3B8"
        autoCapitalize="none"
        autoCorrect={false}
        style={styles.input}
      />

      <View style={styles.actionRow}>
        <Pressable
          onPress={() => setCameraOpen(true)}
          style={styles.cameraBtn}
        >
          <Ionicons
            name="camera-outline"
            size={15}
            color={MCONNECT_COLORS.navy}
          />
          <Text style={styles.cameraBtnText}>
            {capturedUri ? "Retake Photo" : "Capture with Custom Camera"}
          </Text>
        </Pressable>

        {capturedUri ? (
          <Pressable
            onPress={() => onChangeCapturedUri("")}
            style={styles.clearBtn}
          >
            <Text style={styles.clearBtnText}>Clear</Text>
          </Pressable>
        ) : null}
      </View>

      {previewUri ? (
        <View style={styles.previewCard}>
          <Image
            source={{ uri: previewUri }}
            style={styles.thumb}
            contentFit="cover"
          />
          <View style={styles.previewMeta}>
            <Text style={styles.previewTitle}>
              {capturedUri ? "Captured Photo Ready" : "Current Photo URL"}
            </Text>
            <Text numberOfLines={2} style={styles.uriText}>
              {capturedUri || remoteUrl.trim()}
            </Text>
            {capturedUri ? (
              <Text style={styles.localHint}>
                Local camera URI captured (public sync ke liye HTTPS URL ya
                cloud upload use karein).
              </Text>
            ) : null}
          </View>
        </View>
      ) : null}

      <CustomCameraModal
        visible={cameraOpen}
        initialFacing={initialFacing}
        onCapture={(uri) => {
          onChangeCapturedUri(uri);
          setCameraOpen(false);
        }}
        onClose={() => setCameraOpen(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 6 },
  label: {
    fontSize: 12,
    fontWeight: "700",
    color: MCONNECT_COLORS.textSecondary,
  },
  input: {
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: MCONNECT_COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13.5,
    color: MCONNECT_COLORS.text,
  },
  actionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  cameraBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: MCONNECT_COLORS.goldSoft,
    borderWidth: 1,
    borderColor: MCONNECT_COLORS.goldBorder,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 9,
  },
  cameraBtnText: {
    fontSize: 12,
    fontWeight: "700",
    color: MCONNECT_COLORS.navy,
  },
  clearBtn: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: MCONNECT_COLORS.border,
    backgroundColor: "#F8FAFC",
  },
  clearBtnText: {
    fontSize: 12,
    fontWeight: "600",
    color: MCONNECT_COLORS.textSecondary,
  },
  previewCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: MCONNECT_COLORS.border,
    borderRadius: 11,
    padding: 9,
  },
  thumb: {
    width: 48,
    height: 48,
    borderRadius: 10,
    backgroundColor: "#E2E8F0",
  },
  previewMeta: { flex: 1, gap: 2 },
  previewTitle: {
    fontSize: 12,
    fontWeight: "800",
    color: MCONNECT_COLORS.text,
  },
  uriText: {
    fontSize: 11,
    color: MCONNECT_COLORS.textMuted,
  },
  localHint: {
    fontSize: 10.5,
    color: MCONNECT_COLORS.goldDark,
    fontWeight: "600",
  },
});

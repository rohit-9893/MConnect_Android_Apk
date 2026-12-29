import { Ionicons } from "@expo/vector-icons";
import * as Location from "expo-location";
import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Linking,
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
import type { OwnerLocation } from "@/types/mconnect";
import {
  applyManualLocationFieldEdit,
  classifyLocationError,
  isStaleAsyncRequest,
  mapReverseGeocodeToDraft,
  ownerLocationToDraft,
  validateLocationDraft,
  type LocationDraft,
} from "@/utils/location";

const GPS_TIMEOUT_MS = 15000;
const GEOCODE_TIMEOUT_MS = 10000;

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error("TIMEOUT"));
    }, ms);
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

interface LocationPickerModalProps {
  visible: boolean;
  title?: string;
  subtitle?: string;
  initialLocation?: OwnerLocation | null;
  onClose: () => void;
  onConfirm: (location: OwnerLocation) => void;
}

export default function LocationPickerModal({
  visible,
  title = "Select Location",
  subtitle = "GPS se auto-detect karein ya manually apna area, city aur state confirm karein.",
  initialLocation = null,
  onClose,
  onConfirm,
}: LocationPickerModalProps) {
  const [draft, setDraft] = useState<LocationDraft>(() =>
    ownerLocationToDraft(initialLocation)
  );
  const [detecting, setDetecting] = useState(false);
  const [progressLabel, setProgressLabel] = useState("");
  const [statusNote, setStatusNote] = useState("");
  const [error, setError] = useState("");
  const [canOpenSettings, setCanOpenSettings] = useState(false);

  // Monotonic sequence guard prevents stale async GPS/geocode results from overwriting manual edits
  const reqSeqRef = useRef(0);
  const hasManualEditRef = useRef(false);

  useEffect(() => {
    if (visible) {
      reqSeqRef.current += 1;
      hasManualEditRef.current = false;
      setDraft(ownerLocationToDraft(initialLocation));
      setDetecting(false);
      setProgressLabel("");
      setStatusNote("");
      setError("");
      setCanOpenSettings(false);
    } else {
      // Invalidate any in-flight detection when closing/cancelling
      reqSeqRef.current += 1;
      setDetecting(false);
    }
  }, [visible, initialLocation]);

  const handleFieldChange = (
    field: "country" | "state" | "city" | "area" | "postalCode",
    value: string
  ) => {
    hasManualEditRef.current = true;
    // Cancel any stale in-flight GPS update so it cannot clobber the user's manual edit
    reqSeqRef.current += 1;
    setDetecting(false);
    setProgressLabel("");
    setError("");
    setDraft((prev) => applyManualLocationFieldEdit(prev, field, value));
  };

  const handleDetectCurrentLocation = async () => {
    const seq = ++reqSeqRef.current;
    hasManualEditRef.current = false;
    setDetecting(true);
    setError("");
    setStatusNote("");
    setCanOpenSettings(false);
    setProgressLabel("Location permission check ho raha hai...");

    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (isStaleAsyncRequest(seq, reqSeqRef.current)) return;

      if (permission.status !== "granted") {
        const blocked = permission.canAskAgain === false;
        setCanOpenSettings(blocked);
        setError(
          classifyLocationError(
            blocked ? "permission_blocked" : "permission_denied"
          )
        );
        return;
      }

      const servicesEnabled = await Location.hasServicesEnabledAsync();
      if (isStaleAsyncRequest(seq, reqSeqRef.current)) return;

      if (!servicesEnabled) {
        setError(classifyLocationError("services_disabled"));
        return;
      }

      setProgressLabel("GPS location detect ho rahi hai...");
      const pos = await withTimeout(
        Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        }),
        GPS_TIMEOUT_MS
      );
      if (isStaleAsyncRequest(seq, reqSeqRef.current) || hasManualEditRef.current) {
        return;
      }

      const coords = {
        latitude: pos.coords.latitude,
        longitude: pos.coords.longitude,
      };

      setProgressLabel("Area, city aur state resolve ho raha hai...");
      try {
        const results = await withTimeout(
          Location.reverseGeocodeAsync(coords),
          GEOCODE_TIMEOUT_MS
        );
        if (isStaleAsyncRequest(seq, reqSeqRef.current) || hasManualEditRef.current) {
          return;
        }

        const first = Array.isArray(results) && results.length > 0 ? results[0] : null;
        const { draft: nextDraft, incomplete } = mapReverseGeocodeToDraft(
          first,
          coords
        );
        setDraft(nextDraft);

        if (incomplete) {
          setStatusNote(classifyLocationError("geocode_failed"));
        } else {
          setStatusNote(
            "Location detect ho gayi hai! Neeche check karein aur Confirm Location tap karein."
          );
        }
      } catch (geoErr) {
        if (isStaleAsyncRequest(seq, reqSeqRef.current) || hasManualEditRef.current) {
          return;
        }
        setDraft((prev) => ({
          ...prev,
          latitude: coords.latitude,
          longitude: coords.longitude,
          source: "gps",
        }));
        const msg = geoErr instanceof Error ? geoErr.message : "";
        setStatusNote(
          classifyLocationError(
            msg === "TIMEOUT" || msg.toLowerCase().includes("network")
              ? "network"
              : "geocode_failed"
          )
        );
      }
    } catch (err) {
      if (isStaleAsyncRequest(seq, reqSeqRef.current)) return;
      const msg = err instanceof Error ? err.message : "";
      setError(
        classifyLocationError(msg === "TIMEOUT" ? "timeout" : "unknown")
      );
    } finally {
      if (!isStaleAsyncRequest(seq, reqSeqRef.current)) {
        setDetecting(false);
        setProgressLabel("");
      }
    }
  };

  const handleConfirm = () => {
    const result = validateLocationDraft(draft);
    if (result.error || !result.value) {
      setError(result.error || "Please valid location fill karein.");
      return;
    }
    onConfirm(result.value);
    onClose();
  };

  const hasCoords = draft.latitude !== null && draft.longitude !== null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={styles.overlay}
      >
        <View style={styles.sheet}>
          <View style={styles.header}>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>{title}</Text>
              <Text style={styles.subtitle}>{subtitle}</Text>
            </View>
            <Pressable onPress={onClose} hitSlop={10}>
              <Ionicons name="close" size={22} color={MCONNECT_COLORS.text} />
            </Pressable>
          </View>

          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.body}
          >
            {/* Rapido / Flipkart inspired GPS Detect CTA */}
            <Pressable
              onPress={handleDetectCurrentLocation}
              disabled={detecting}
              style={[styles.gpsBtn, detecting && styles.gpsBtnDisabled]}
            >
              {detecting ? (
                <ActivityIndicator size="small" color={MCONNECT_COLORS.navy} />
              ) : (
                <View style={styles.gpsIconWrap}>
                  <Ionicons
                    name="locate"
                    size={18}
                    color={MCONNECT_COLORS.navy}
                  />
                </View>
              )}
              <View style={{ flex: 1 }}>
                <Text style={styles.gpsBtnTitle}>
                  {detecting ? "Detecting location..." : "Use Current Location"}
                </Text>
                <Text style={styles.gpsBtnSub}>
                  {progressLabel ||
                    "Foreground GPS use hoga — background tracking nahi"}
                </Text>
              </View>
              {!detecting ? (
                <Ionicons
                  name="chevron-forward"
                  size={18}
                  color={MCONNECT_COLORS.navy}
                />
              ) : null}
            </Pressable>

            {error ? (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{error}</Text>
                <View style={styles.errorActions}>
                  <Pressable
                    onPress={handleDetectCurrentLocation}
                    style={styles.retryChip}
                  >
                    <Text style={styles.retryChipText}>Retry GPS</Text>
                  </Pressable>
                  {canOpenSettings ? (
                    <Pressable
                      onPress={() => {
                        Linking.openSettings().catch(() => {});
                      }}
                      style={styles.settingsChip}
                    >
                      <Text style={styles.settingsChipText}>Open Settings</Text>
                    </Pressable>
                  ) : null}
                </View>
              </View>
            ) : null}

            {statusNote ? (
              <View style={styles.infoBox}>
                <Ionicons
                  name="information-circle-outline"
                  size={16}
                  color="#1E40AF"
                />
                <Text style={styles.infoText}>{statusNote}</Text>
              </View>
            ) : null}

            <View style={styles.dividerRow}>
              <View style={styles.dividerLine} />
              <Text style={styles.dividerLabel}>CONFIRM / MANUAL ENTRY</Text>
              <View style={styles.dividerLine} />
            </View>

            <View style={styles.fieldRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>City *</Text>
                <TextInput
                  style={styles.input}
                  placeholder="e.g. Indore"
                  placeholderTextColor="#94A3B8"
                  value={draft.city}
                  onChangeText={(v) => handleFieldChange("city", v)}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>State *</Text>
                <TextInput
                  style={styles.input}
                  placeholder="e.g. Madhya Pradesh"
                  placeholderTextColor="#94A3B8"
                  value={draft.state}
                  onChangeText={(v) => handleFieldChange("state", v)}
                />
              </View>
            </View>

            <View style={styles.fieldRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>Country *</Text>
                <TextInput
                  style={styles.input}
                  placeholder="e.g. India"
                  placeholderTextColor="#94A3B8"
                  value={draft.country}
                  onChangeText={(v) => handleFieldChange("country", v)}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>Area / Locality</Text>
                <TextInput
                  style={styles.input}
                  placeholder="e.g. Annapurna"
                  placeholderTextColor="#94A3B8"
                  value={draft.area}
                  onChangeText={(v) => handleFieldChange("area", v)}
                />
              </View>
            </View>

            <View>
              <Text style={styles.label}>Postal Code (Optional &amp; Private)</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. 452009"
                placeholderTextColor="#94A3B8"
                autoCapitalize="characters"
                maxLength={12}
                value={draft.postalCode}
                onChangeText={(v) => handleFieldChange("postalCode", v)}
              />
            </View>

            <View style={styles.privacyBox}>
              <Ionicons
                name="shield-checkmark-outline"
                size={15}
                color={MCONNECT_COLORS.whatsapp}
              />
              <Text style={styles.privacyText}>
                {hasCoords
                  ? "GPS pin private rahega. Public directory par sirf Area, City aur State dikhega. Manual edit par old GPS pin automatically clear ho jayega."
                  : "Public directory aur Digital Card par sirf Area, City aur State dikhega. Postal code aur GPS pin hamesha private rehte hain."}
              </Text>
            </View>
          </ScrollView>

          <View style={styles.footer}>
            <Pressable onPress={onClose} style={styles.cancelBtn}>
              <Text style={styles.cancelText}>Cancel</Text>
            </Pressable>
            <Pressable onPress={handleConfirm} style={styles.confirmBtn}>
              <Ionicons
                name="checkmark-circle"
                size={16}
                color={MCONNECT_COLORS.navy}
              />
              <Text style={styles.confirmText}>Confirm Location</Text>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(2, 6, 23, 0.58)",
    justifyContent: "flex-end",
  },
  sheet: {
    backgroundColor: MCONNECT_COLORS.white,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: "90%",
    overflow: "hidden",
  },
  header: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: MCONNECT_COLORS.border,
  },
  title: {
    fontSize: 18,
    fontWeight: "900",
    color: MCONNECT_COLORS.navy,
  },
  subtitle: {
    fontSize: 12,
    color: "#64748B",
    marginTop: 2,
    lineHeight: 16,
  },
  body: {
    padding: 18,
    gap: 12,
  },
  gpsBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: "#FEF9C3",
    borderWidth: 1.5,
    borderColor: MCONNECT_COLORS.gold,
    borderRadius: 14,
    padding: 13,
  },
  gpsBtnDisabled: {
    opacity: 0.78,
  },
  gpsIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: MCONNECT_COLORS.gold,
    alignItems: "center",
    justifyContent: "center",
  },
  gpsBtnTitle: {
    fontSize: 14,
    fontWeight: "800",
    color: MCONNECT_COLORS.navy,
  },
  gpsBtnSub: {
    fontSize: 11,
    color: "#475569",
    marginTop: 1,
  },
  errorBox: {
    backgroundColor: "#FEF2F2",
    borderWidth: 1,
    borderColor: "#FECACA",
    borderRadius: 12,
    padding: 11,
    gap: 8,
  },
  errorText: {
    fontSize: 12,
    color: "#991B1B",
    lineHeight: 17,
    fontWeight: "600",
  },
  errorActions: {
    flexDirection: "row",
    gap: 8,
  },
  retryChip: {
    backgroundColor: MCONNECT_COLORS.white,
    borderWidth: 1,
    borderColor: "#FCA5A5",
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  retryChipText: {
    fontSize: 11.5,
    fontWeight: "700",
    color: "#991B1B",
  },
  settingsChip: {
    backgroundColor: MCONNECT_COLORS.navy,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  settingsChipText: {
    fontSize: 11.5,
    fontWeight: "700",
    color: MCONNECT_COLORS.white,
  },
  infoBox: {
    flexDirection: "row",
    gap: 8,
    alignItems: "flex-start",
    backgroundColor: "#EFF6FF",
    borderWidth: 1,
    borderColor: "#BFDBFE",
    borderRadius: 12,
    padding: 10,
  },
  infoText: {
    flex: 1,
    fontSize: 11.5,
    color: "#1E3A8A",
    lineHeight: 16,
    fontWeight: "600",
  },
  dividerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginVertical: 2,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: MCONNECT_COLORS.border,
  },
  dividerLabel: {
    fontSize: 10,
    fontWeight: "800",
    color: "#64748B",
    letterSpacing: 0.6,
  },
  fieldRow: {
    flexDirection: "row",
    gap: 10,
  },
  label: {
    fontSize: 11.5,
    fontWeight: "700",
    color: "#334155",
    marginBottom: 4,
  },
  input: {
    borderWidth: 1,
    borderColor: MCONNECT_COLORS.border,
    borderRadius: 11,
    backgroundColor: "#F8FAFC",
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13.5,
    color: MCONNECT_COLORS.text,
  },
  privacyBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 7,
    backgroundColor: "#F0FDF4",
    borderWidth: 1,
    borderColor: "#BBF7D0",
    borderRadius: 11,
    padding: 10,
  },
  privacyText: {
    flex: 1,
    fontSize: 11,
    color: "#166534",
    lineHeight: 15,
  },
  footer: {
    flexDirection: "row",
    gap: 10,
    paddingHorizontal: 18,
    paddingTop: 12,
    paddingBottom: Platform.OS === "ios" ? 28 : 16,
    borderTopWidth: 1,
    borderTopColor: MCONNECT_COLORS.border,
    backgroundColor: MCONNECT_COLORS.white,
  },
  cancelBtn: {
    flex: 1,
    borderWidth: 1,
    borderColor: MCONNECT_COLORS.border,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  cancelText: {
    fontSize: 13.5,
    fontWeight: "700",
    color: "#475569",
  },
  confirmBtn: {
    flex: 1.6,
    flexDirection: "row",
    gap: 6,
    backgroundColor: MCONNECT_COLORS.gold,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  confirmText: {
    fontSize: 13.5,
    fontWeight: "900",
    color: MCONNECT_COLORS.navy,
  },
});

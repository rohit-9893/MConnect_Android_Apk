import { Ionicons } from "@expo/vector-icons";
import type { BarcodeScanningResult } from "expo-camera";
import { useFocusEffect } from "expo-router";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import {
  BusinessHoursDetailView,
  CommunityOfferBanner,
} from "@/components/business/BusinessInfoSections";
import CustomCameraModal from "@/components/common/CustomCameraModal";
import MConnectTopBar from "@/components/layout/MConnectTopBar";
import { MCONNECT_COLORS } from "@/constants/mconnect";
import { useMConnect } from "@/context/MConnectContext";
import { extractQrToken } from "@/services/api";
import type { Member, Shop } from "@/types/mconnect";
import {
  callPhoneNumber,
  openMapsLocation,
  openWebsiteUrl,
  openWhatsAppChat,
} from "@/utils/linking";
import { classifyQrResolveError, type ScannerErrorInfo } from "@/utils/qrScan";
import { saveOrShareVcf } from "@/utils/vcf";

type ScanResultState =
  | { type: "business"; business: Shop }
  | ({ type: "error"; retryRawValue: string } & ScannerErrorInfo)
  | { type: "member"; member: Partial<Member> }
  | { type: "unknown"; raw: string }
  | null;

export default function ScannerScreen() {
  const { resolvePublicQrToken, createScanEventId, recordQrScan } =
    useMConnect();

  const [mode, setMode] = useState<"camera" | "manual">("camera");
  const [manualInput, setManualInput] = useState("");
  const [isCameraModalOpen, setIsCameraModalOpen] = useState(false);
  const [isResolving, setIsResolving] = useState(false);
  const [scanResult, setScanResult] = useState<ScanResultState>(null);

  const scanLockRef = useRef(false);
  const visitSeqRef = useRef(0);
  const userDismissedCameraRef = useRef(false);
  const stateRef = useRef({ mode, scanResult, isResolving });
  stateRef.current = { mode, scanResult, isResolving };

  useEffect(() => {
    return () => {
      visitSeqRef.current += 1;
    };
  }, []);

  useFocusEffect(
    useCallback(() => {
      const current = stateRef.current;
      if (
        current.mode === "camera" &&
        !current.scanResult &&
        !current.isResolving &&
        !userDismissedCameraRef.current
      ) {
        setIsCameraModalOpen(true);
      }
      return () => {
        setIsCameraModalOpen(false);
        userDismissedCameraRef.current = false;
      };
    }, [])
  );

  const resetScanner = () => {
    visitSeqRef.current += 1;
    scanLockRef.current = false;
    userDismissedCameraRef.current = false;
    setScanResult(null);
    if (mode === "camera") {
      setIsCameraModalOpen(true);
    }
  };

  const openCustomQrCamera = () => {
    userDismissedCameraRef.current = false;
    setMode("camera");
    setIsCameraModalOpen(true);
  };

  const handleCloseCamera = () => {
    userDismissedCameraRef.current = true;
    setIsCameraModalOpen(false);
  };

  const processQrValue = useCallback(
    async (rawValue: string, options?: { forceRetry?: boolean }) => {
      const value = String(rawValue || "").trim();
      if (!value) {
        scanLockRef.current = false;
        return;
      }

      if (!options?.forceRetry && scanLockRef.current) {
        return;
      }

      scanLockRef.current = true;
      visitSeqRef.current += 1;
      const activeVisitSeq = visitSeqRef.current;

      const qrToken = extractQrToken(value);
      if (qrToken) {
        setIsResolving(true);
        try {
          const business = await resolvePublicQrToken(qrToken);
          if (visitSeqRef.current !== activeVisitSeq) return;

          // Render verified business profile immediately; record qualified visit asynchronously.
          setScanResult({ type: "business", business });
          const clientEventId = createScanEventId();
          void recordQrScan(qrToken, clientEventId, "mobile_app");
        } catch (err) {
          if (visitSeqRef.current !== activeVisitSeq) return;
          const errInfo = classifyQrResolveError(err);
          setScanResult({
            type: "error",
            retryRawValue: value,
            ...errInfo,
          });
        } finally {
          if (visitSeqRef.current === activeVisitSeq) {
            setIsResolving(false);
          }
        }
        return;
      }

      if (value.includes("BEGIN:VCARD")) {
        const lines = value.split(/\r?\n/);
        const fnLine = lines.find((l) => l.startsWith("FN:"));
        const orgLine = lines.find((l) => l.startsWith("ORG:"));
        const telLine = lines.find((l) => l.startsWith("TEL"));
        const name = fnLine ? fnLine.replace("FN:", "").trim() : "Member";
        const businessName = orgLine ? orgLine.replace("ORG:", "").trim() : "";
        const mobile = telLine ? telLine.split(":").pop()?.trim() : "";

        setScanResult({
          type: "member",
          member: { name, businessName, mobile },
        });
        return;
      }

      setScanResult({ type: "unknown", raw: value });
    },
    [createScanEventId, recordQrScan, resolvePublicQrToken]
  );

  const handleBarcodeScanned = useCallback(
    (result: BarcodeScanningResult) => {
      if (scanLockRef.current || scanResult || isResolving) return;
      setIsCameraModalOpen(false);
      processQrValue(result.data);
    },
    [processQrValue, scanResult, isResolving]
  );

  return (
    <View style={styles.screen}>
      <MConnectTopBar />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.headerBlock}>
          <Text style={styles.eyebrow}>LIVE QR &amp; CONTACT SCANNER</Text>
          <Text style={styles.title}>Scan QR</Text>
          <Text style={styles.subtitle}>
            Shop Counter QR scan karein live business profile dekhne ke liye ya
            Member Card QR scan karke contact save karein
          </Text>
        </View>

        {/* Mode Switcher */}
        <View style={styles.modeSwitch}>
          <Pressable
            onPress={() => {
              if (!scanResult && !isResolving) {
                openCustomQrCamera();
              } else {
                setMode("camera");
              }
            }}
            style={[styles.modeTab, mode === "camera" && styles.modeTabActive]}
          >
            <Ionicons
              name="camera-outline"
              size={15}
              color={
                mode === "camera"
                  ? MCONNECT_COLORS.navy
                  : MCONNECT_COLORS.textMuted
              }
            />
            <Text
              style={[
                styles.modeText,
                mode === "camera" && styles.modeTextActive,
              ]}
            >
              Live Camera
            </Text>
          </Pressable>

          <Pressable
            onPress={() => setMode("manual")}
            style={[styles.modeTab, mode === "manual" && styles.modeTabActive]}
          >
            <Ionicons
              name="link-outline"
              size={15}
              color={
                mode === "manual"
                  ? MCONNECT_COLORS.navy
                  : MCONNECT_COLORS.textMuted
              }
            />
            <Text
              style={[
                styles.modeText,
                mode === "manual" && styles.modeTextActive,
              ]}
            >
              Enter QR Link
            </Text>
          </Pressable>
        </View>

        {isResolving ? (
          <View style={styles.loadingCard}>
            <ActivityIndicator size="large" color={MCONNECT_COLORS.navy} />
            <Text style={styles.loadingTitle}>Verifying QR Code...</Text>
            <Text style={styles.loadingSub}>
              Backend se verified business details fetch ki ja rahi hain
            </Text>
          </View>
        ) : scanResult ? (
          <View style={styles.resultSection}>
            {scanResult.type === "business" ? (
              <View style={styles.shopResultCard}>
                <View style={styles.successCircle}>
                  <Ionicons
                    name="checkmark-circle"
                    size={36}
                    color={MCONNECT_COLORS.whatsapp}
                  />
                </View>
                <Text style={styles.resultEyebrow}>VERIFIED BUSINESS QR</Text>
                <Text style={styles.resultTitle}>
                  {scanResult.business.name}
                </Text>
                <Text style={styles.resultSub}>
                  {scanResult.business.kshetra} · {scanResult.business.category}
                </Text>

                {scanResult.business.description ? (
                  <Text style={styles.descText}>
                    {scanResult.business.description}
                  </Text>
                ) : null}

                {scanResult.business.ownerName ? (
                  <Text style={styles.ownerText}>
                    Owner: {scanResult.business.ownerName}
                    {scanResult.business.ownerGotra
                      ? ` (${scanResult.business.ownerGotra})`
                      : ""}
                  </Text>
                ) : null}

                <CommunityOfferBanner
                  offer={scanResult.business.publicCommunityOffer}
                />

                <BusinessHoursDetailView
                  hours={scanResult.business.businessHours}
                />

                <View style={styles.quickActionGrid}>
                  {scanResult.business.mobile ? (
                    <Pressable
                      onPress={() => callPhoneNumber(scanResult.business.mobile)}
                      style={styles.actionPill}
                    >
                      <Ionicons
                        name="call-outline"
                        size={14}
                        color={MCONNECT_COLORS.navy}
                      />
                      <Text style={styles.actionPillText}>Call</Text>
                    </Pressable>
                  ) : null}
                  {scanResult.business.whatsappNumber ? (
                    <Pressable
                      onPress={() =>
                        openWhatsAppChat(
                          scanResult.business.whatsappNumber,
                          `Jai Mahesh! Scanned "${scanResult.business.name}" QR on MConnect.`
                        )
                      }
                      style={styles.actionPill}
                    >
                      <Ionicons
                        name="logo-whatsapp"
                        size={14}
                        color={MCONNECT_COLORS.whatsapp}
                      />
                      <Text style={styles.actionPillText}>WhatsApp</Text>
                    </Pressable>
                  ) : null}
                  {scanResult.business.address || scanResult.business.mapUrl ? (
                    <Pressable
                      onPress={() =>
                        openMapsLocation(
                          scanResult.business.mapUrl,
                          scanResult.business.address || scanResult.business.name
                        )
                      }
                      style={styles.actionPill}
                    >
                      <Ionicons name="location-outline" size={14} color="#1D4ED8" />
                      <Text style={styles.actionPillText}>Maps</Text>
                    </Pressable>
                  ) : null}
                  {scanResult.business.website ? (
                    <Pressable
                      onPress={() => openWebsiteUrl(scanResult.business.website)}
                      style={styles.actionPill}
                    >
                      <Ionicons name="globe-outline" size={14} color="#1D4ED8" />
                      <Text style={styles.actionPillText}>Website</Text>
                    </Pressable>
                  ) : null}
                </View>

                <Pressable onPress={resetScanner} style={styles.primaryNavyBtn}>
                  <Text style={styles.primaryNavyText}>Scan Another QR</Text>
                </Pressable>
              </View>
            ) : scanResult.type === "error" ? (
              <View style={styles.memberResultCard}>
                <Ionicons
                  name={
                    scanResult.kind === "network"
                      ? "cloud-offline-outline"
                      : "alert-circle-outline"
                  }
                  size={36}
                  color={MCONNECT_COLORS.danger}
                />
                <Text style={styles.resultTitle}>{scanResult.title}</Text>
                <Text style={styles.resultSub}>{scanResult.message}</Text>
                {scanResult.canRetry ? (
                  <View style={styles.resultBtns}>
                    <Pressable
                      onPress={() =>
                        processQrValue(scanResult.retryRawValue, {
                          forceRetry: true,
                        })
                      }
                      style={[styles.allowCameraBtn, { flex: 1 }]}
                    >
                      <Text style={styles.allowCameraText}>Retry</Text>
                    </Pressable>
                    <Pressable onPress={resetScanner} style={styles.outlineBtn}>
                      <Text style={styles.outlineText}>Scan Another</Text>
                    </Pressable>
                  </View>
                ) : (
                  <Pressable onPress={resetScanner} style={styles.primaryNavyBtn}>
                    <Text style={styles.primaryNavyText}>Scan Another QR</Text>
                  </Pressable>
                )}
              </View>
            ) : scanResult.type === "member" ? (
              <View style={styles.memberResultCard}>
                <Ionicons
                  name="checkmark-circle"
                  size={34}
                  color={MCONNECT_COLORS.whatsapp}
                />
                <Text style={styles.memberTag}>MEMBER CONTACT QR SCANNED</Text>
                <Text style={styles.resultTitle}>
                  {scanResult.member.name}
                </Text>
                {scanResult.member.businessName ? (
                  <Text style={styles.resultSub}>
                    {scanResult.member.businessName}
                  </Text>
                ) : null}

                <View style={styles.resultBtns}>
                  <Pressable
                    onPress={() => saveOrShareVcf(scanResult.member)}
                    style={styles.primaryNavyBtn}
                  >
                    <Ionicons
                      name="download-outline"
                      size={15}
                      color={MCONNECT_COLORS.white}
                    />
                    <Text style={styles.primaryNavyText}>
                      Save Contact (.vcf)
                    </Text>
                  </Pressable>
                  <Pressable onPress={resetScanner} style={styles.outlineBtn}>
                    <Text style={styles.outlineText}>Scan Another</Text>
                  </Pressable>
                </View>
              </View>
            ) : (
              <View style={styles.memberResultCard}>
                <Ionicons
                  name="qr-code-outline"
                  size={30}
                  color={MCONNECT_COLORS.goldDark}
                />
                <Text style={styles.resultTitle}>QR Code Scanned</Text>
                <Text style={styles.rawText} numberOfLines={4}>
                  {scanResult.raw}
                </Text>
                <Pressable onPress={resetScanner} style={styles.primaryNavyBtn}>
                  <Text style={styles.primaryNavyText}>Scan Again</Text>
                </Pressable>
              </View>
            )}
          </View>
        ) : mode === "camera" ? (
          <View style={styles.permCard}>
            <View style={styles.cameraIconCircle}>
              <Ionicons
                name="qr-code-outline"
                size={34}
                color={MCONNECT_COLORS.navy}
              />
            </View>
            <Text style={styles.permTitle}>Full-Screen Custom QR Camera</Text>
            <Text style={styles.permSub}>
              Shop Counter QR aur Member Card QR scan karne ke liye full-screen
              Custom Camera open karein.
            </Text>
            <View style={styles.permBtns}>
              <Pressable
                onPress={openCustomQrCamera}
                style={styles.allowCameraBtn}
              >
                <Text style={styles.allowCameraText}>Open QR Camera</Text>
              </Pressable>
              <Pressable
                onPress={() => setMode("manual")}
                style={styles.outlineBtn}
              >
                <Text style={styles.outlineText}>Enter QR Link</Text>
              </Pressable>
            </View>
          </View>
        ) : (
          <View style={styles.manualCard}>
            <Text style={styles.groupLabel}>RESOLVE BUSINESS QR LINK / TOKEN</Text>
            <Text style={styles.permSub}>
              https://.../b/&lt;32-char-token&gt; ya direct 32-char QR token paste
              karke live verify karein.
            </Text>
            <TextInput
              value={manualInput}
              onChangeText={setManualInput}
              placeholder="Paste QR deep link or 32-char token..."
              placeholderTextColor="#94A3B8"
              autoCapitalize="none"
              autoCorrect={false}
              style={styles.manualInput}
            />
            <Pressable
              onPress={() => processQrValue(manualInput)}
              disabled={!manualInput.trim() || isResolving}
              style={styles.allowCameraBtn}
            >
              <Text style={styles.allowCameraText}>Verify QR Code</Text>
            </Pressable>
          </View>
        )}
      </ScrollView>
      <CustomCameraModal
        visible={isCameraModalOpen}
        mode="qr"
        initialFacing="back"
        onBarcodeScanned={handleBarcodeScanned}
        secondaryActionLabel="Enter QR Link"
        onSecondaryAction={() => {
          userDismissedCameraRef.current = true;
          setIsCameraModalOpen(false);
          setMode("manual");
        }}
        onClose={handleCloseCamera}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: MCONNECT_COLORS.surface },
  scrollContent: { padding: 14, gap: 14, paddingBottom: 32 },
  headerBlock: { gap: 3 },
  eyebrow: {
    fontSize: 10.5,
    fontWeight: "800",
    color: MCONNECT_COLORS.goldDark,
    letterSpacing: 0.6,
  },
  title: { fontSize: 22, fontWeight: "900", color: MCONNECT_COLORS.text },
  subtitle: {
    fontSize: 12.5,
    color: MCONNECT_COLORS.textMuted,
    lineHeight: 18,
  },
  modeSwitch: {
    flexDirection: "row",
    backgroundColor: MCONNECT_COLORS.white,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: MCONNECT_COLORS.border,
    padding: 4,
    gap: 6,
  },
  modeTab: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 9,
    borderRadius: 9,
  },
  modeTabActive: { backgroundColor: MCONNECT_COLORS.gold },
  modeText: {
    fontSize: 12.5,
    fontWeight: "700",
    color: MCONNECT_COLORS.textMuted,
  },
  modeTextActive: { color: MCONNECT_COLORS.navy },
  loadingCard: {
    backgroundColor: MCONNECT_COLORS.white,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: MCONNECT_COLORS.border,
    padding: 28,
    alignItems: "center",
    gap: 10,
  },
  loadingTitle: { fontSize: 16, fontWeight: "800", color: MCONNECT_COLORS.text },
  loadingSub: {
    fontSize: 12.5,
    color: MCONNECT_COLORS.textMuted,
    textAlign: "center",
  },
  permCard: {
    backgroundColor: MCONNECT_COLORS.white,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: MCONNECT_COLORS.border,
    padding: 24,
    alignItems: "center",
    gap: 10,
  },
  cameraIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: MCONNECT_COLORS.gold,
    alignItems: "center",
    justifyContent: "center",
  },
  permTitle: { fontSize: 16, fontWeight: "800", color: MCONNECT_COLORS.text },
  permSub: {
    fontSize: 12.5,
    color: MCONNECT_COLORS.textMuted,
    textAlign: "center",
    lineHeight: 18,
  },
  permBtns: { flexDirection: "row", gap: 8, marginTop: 4 },
  allowCameraBtn: {
    backgroundColor: MCONNECT_COLORS.gold,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 10,
    alignItems: "center",
  },
  allowCameraText: {
    fontSize: 12.5,
    fontWeight: "800",
    color: MCONNECT_COLORS.navy,
  },
  manualCard: {
    backgroundColor: MCONNECT_COLORS.white,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: MCONNECT_COLORS.border,
    padding: 18,
    gap: 10,
  },
  groupLabel: {
    fontSize: 11,
    fontWeight: "800",
    color: "#64748B",
    letterSpacing: 0.6,
  },
  manualInput: {
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: MCONNECT_COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13.5,
    color: MCONNECT_COLORS.text,
  },
  resultSection: { gap: 12 },
  shopResultCard: {
    backgroundColor: MCONNECT_COLORS.white,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: MCONNECT_COLORS.whatsappBorder,
    padding: 18,
    alignItems: "center",
    gap: 8,
  },
  memberResultCard: {
    backgroundColor: MCONNECT_COLORS.white,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: MCONNECT_COLORS.border,
    padding: 18,
    alignItems: "center",
    gap: 8,
  },
  successCircle: { marginBottom: 2 },
  resultEyebrow: {
    fontSize: 10.5,
    fontWeight: "800",
    color: MCONNECT_COLORS.whatsapp,
    letterSpacing: 0.6,
  },
  memberTag: {
    fontSize: 10.5,
    fontWeight: "800",
    color: MCONNECT_COLORS.goldDark,
    letterSpacing: 0.6,
  },
  resultTitle: {
    fontSize: 18,
    fontWeight: "900",
    color: MCONNECT_COLORS.text,
    textAlign: "center",
  },
  resultSub: {
    fontSize: 12.5,
    color: MCONNECT_COLORS.textMuted,
    textAlign: "center",
  },
  descText: {
    fontSize: 12.5,
    color: MCONNECT_COLORS.textSecondary,
    textAlign: "center",
    lineHeight: 18,
  },
  ownerText: {
    fontSize: 12,
    fontWeight: "700",
    color: MCONNECT_COLORS.navy,
  },
  quickActionGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 8,
    marginTop: 4,
  },
  actionPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: MCONNECT_COLORS.border,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  actionPillText: {
    fontSize: 12,
    fontWeight: "700",
    color: MCONNECT_COLORS.text,
  },
  rawText: {
    fontSize: 12,
    color: MCONNECT_COLORS.textSecondary,
    backgroundColor: "#F8FAFC",
    padding: 10,
    borderRadius: 8,
    width: "100%",
  },
  resultBtns: { flexDirection: "row", gap: 8, marginTop: 8, width: "100%" },
  primaryNavyBtn: {
    width: "100%",
    marginTop: 8,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: MCONNECT_COLORS.navy,
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 10,
  },
  primaryNavyText: {
    fontSize: 12.5,
    fontWeight: "800",
    color: MCONNECT_COLORS.white,
  },
  outlineBtn: {
    flex: 1,
    backgroundColor: MCONNECT_COLORS.white,
    borderWidth: 1,
    borderColor: MCONNECT_COLORS.border,
    paddingVertical: 11,
    paddingHorizontal: 12,
    borderRadius: 10,
    alignItems: "center",
  },
  outlineText: { fontSize: 12.5, fontWeight: "700", color: "#334155" },
});

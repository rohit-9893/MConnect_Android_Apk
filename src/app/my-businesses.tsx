import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import React, { useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from "react-native";
import QRCode from "react-native-qrcode-svg";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  CompactHoursPill,
  CompactOfferBadge,
} from "@/components/business/BusinessInfoSections";
import { MCONNECT_COLORS } from "@/constants/mconnect";
import { useMConnect } from "@/context/MConnectContext";
import type { Shop } from "@/types/mconnect";
import { openMapsLocation } from "@/utils/linking";
import { shareQrSvgAsPng } from "@/utils/qrShare";

export default function MyBusinessesScreen() {
  const insets = useSafeAreaInsets();
  const {
    myBusinesses,
    businessQrMap,
    displayName,
    refreshOwnAccount,
    archiveBusiness,
    resubmitBusiness,
    getBusinessQr,
    generateBusinessQr,
    regenerateBusinessQr,
    openBusinessModal,
  } = useMConnect();

  const [refreshing, setRefreshing] = useState(false);
  const [expandedQrId, setExpandedQrId] = useState<string | null>(null);
  const [qrLoadingId, setQrLoadingId] = useState<string | null>(null);
  const qrRefs = useRef<
    Record<string, { toDataURL?: (cb: (data: string) => void) => void } | null>
  >({});

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await refreshOwnAccount();
      if (expandedQrId) {
        await getBusinessQr(expandedQrId).catch(() => {});
      }
    } finally {
      setRefreshing(false);
    }
  };

  const handleToggleQr = async (businessId: string) => {
    if (expandedQrId === businessId) {
      setExpandedQrId(null);
      return;
    }

    setExpandedQrId(businessId);
    setQrLoadingId(businessId);
    try {
      await getBusinessQr(businessId);
    } catch (err) {
      Alert.alert(
        "QR Error",
        err instanceof Error ? err.message : "QR load nahi ho paaya."
      );
    } finally {
      setQrLoadingId(null);
    }
  };

  const handleGenerateQr = async (businessId: string) => {
    setQrLoadingId(businessId);
    try {
      await generateBusinessQr(businessId);
    } catch (err) {
      Alert.alert(
        "QR Generate Error",
        err instanceof Error ? err.message : "QR generate nahi ho paaya."
      );
    } finally {
      setQrLoadingId(null);
    }
  };

  const handleConfirmRegenerateQr = (shop: Shop) => {
    Alert.alert(
      "Regenerate Business QR?",
      `Warning: "${shop.name}" ke sabhi purane printed aur shared QR codes permanently kaam karna band kar denge. Continue karein?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Regenerate QR",
          style: "destructive",
          onPress: async () => {
            setQrLoadingId(shop.id);
            try {
              await regenerateBusinessQr(shop.id);
            } catch (err) {
              Alert.alert(
                "Regenerate Failed",
                err instanceof Error ? err.message : "QR regenerate fail hua."
              );
            } finally {
              setQrLoadingId(null);
            }
          },
        },
      ]
    );
  };

  const handleConfirmArchive = (shop: Shop) => {
    Alert.alert(
      "Archive Business",
      `Kya aap "${shop.name}" ko permanently archive karna chahte hain?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Archive",
          style: "destructive",
          onPress: () => archiveBusiness(shop.id).catch(() => {}),
        },
      ]
    );
  };

  return (
    <View style={styles.screen}>
      {/* Top Header */}
      <View
        style={[styles.headerBar, { paddingTop: Math.max(insets.top, 10) }]}
      >
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={20} color={MCONNECT_COLORS.text} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle}>
            My Businesses ({myBusinesses.length})
          </Text>
          <Text style={styles.headerSub}>
            {displayName} · Registered Shops &amp; QR
          </Text>
        </View>
        <Pressable
          onPress={() => openBusinessModal(null)}
          style={styles.addBtn}
        >
          <Text style={styles.addBtnText}>+ Shop</Text>
        </Pressable>
      </View>

      <FlatList
        data={myBusinesses}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={MCONNECT_COLORS.navy}
          />
        }
        renderItem={({ item: shop }) => {
          const showQr = expandedQrId === shop.id;
          const qrState = businessQrMap[shop.id];
          const loadingQr = qrLoadingId === shop.id;

          return (
            <View style={styles.card}>
              <View style={styles.cardTop}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.shopName}>{shop.name}</Text>
                  <Text style={styles.shopMeta}>
                    {shop.category} · {shop.kshetra}
                  </Text>
                </View>
                <View
                  style={[
                    styles.statusBadge,
                    shop.approvalStatus === "approved"
                      ? styles.statusApproved
                      : shop.approvalStatus === "rejected"
                      ? styles.statusRejected
                      : styles.statusPending,
                  ]}
                >
                  <Text style={styles.statusText}>
                    {(shop.approvalStatus || "pending").toUpperCase()}
                  </Text>
                </View>
              </View>

              {shop.approvalStatus === "rejected" ? (
                <View style={styles.rejectedBanner}>
                  <Text style={styles.rejectedText}>
                    {shop.rejectionReason ||
                      "Business moderation rejected — update karke resubmit karein."}
                  </Text>
                  <Pressable
                    onPress={() => resubmitBusiness(shop.id).catch(() => {})}
                    style={styles.resubmitChip}
                  >
                    <Text style={styles.resubmitText}>Resubmit</Text>
                  </Pressable>
                </View>
              ) : null}

              {shop.address ? (
                <View style={styles.infoRow}>
                  <Ionicons name="location-outline" size={14} color="#64748B" />
                  <Text style={[styles.infoText, { flex: 1 }]}>
                    {shop.address}
                  </Text>
                  <Pressable
                    onPress={() => openMapsLocation(shop.mapUrl, shop.address)}
                  >
                    <Text style={styles.mapLink}>Map</Text>
                  </Pressable>
                </View>
              ) : null}

              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                <CompactHoursPill
                  hours={shop.businessHours}
                  showMissingLabel={true}
                />
                {shop.communityOffer?.enabled ? (
                  <CompactOfferBadge offer={shop.publicCommunityOffer} />
                ) : shop.communityOffer?.title ? (
                  <View
                    style={{
                      paddingHorizontal: 8,
                      paddingVertical: 3,
                      borderRadius: 999,
                      backgroundColor: "#F1F5F9",
                      borderWidth: 1,
                      borderColor: "#CBD5E1",
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 10.5,
                        fontWeight: "700",
                        color: "#475569",
                      }}
                    >
                      Offer Draft (Disabled): {shop.communityOffer.title}
                    </Text>
                  </View>
                ) : null}
              </View>

              {showQr ? (
                <View style={styles.qrPreviewBox}>
                  {loadingQr ? (
                    <ActivityIndicator
                      size="small"
                      color={MCONNECT_COLORS.navy}
                    />
                  ) : qrState?.hasQr && qrState.qrPayload ? (
                    <>
                      <QRCode
                        value={qrState.qrPayload}
                        size={156}
                        ecl="M"
                        quietZone={6}
                        getRef={(ref) => {
                          qrRefs.current[shop.id] = ref;
                        }}
                      />
                      <Text style={styles.qrIdText}>{qrState.qrPayload}</Text>
                      <Text style={styles.qrHint}>
                        {qrState.isScannable
                          ? "Active & Scannable by public"
                          : "Awaiting approval / eligibility — scannable hote hi live kaam karega."}
                      </Text>
                      <View style={styles.qrBtnsRow}>
                        <Pressable
                          onPress={() =>
                            shareQrSvgAsPng(
                              qrRefs.current[shop.id] || null,
                              `${shop.name}-counter-qr`,
                              `Share ${shop.name} Counter QR`
                            )
                          }
                          style={styles.downloadQrBtn}
                        >
                          <Ionicons
                            name="download-outline"
                            size={14}
                            color={MCONNECT_COLORS.navy}
                          />
                          <Text style={styles.downloadQrText}>Share PNG</Text>
                        </Pressable>

                        <Pressable
                          onPress={() => handleConfirmRegenerateQr(shop)}
                          style={styles.regenBtn}
                        >
                          <Ionicons
                            name="refresh-outline"
                            size={14}
                            color={MCONNECT_COLORS.danger}
                          />
                          <Text style={styles.regenText}>Regenerate</Text>
                        </Pressable>
                      </View>
                    </>
                  ) : (
                    <>
                      <Text style={styles.qrHint}>
                        Is business ka Counter QR abhi generate nahi hua hai.
                      </Text>
                      <Pressable
                        onPress={() => handleGenerateQr(shop.id)}
                        style={styles.downloadQrBtn}
                      >
                        <Ionicons
                          name="qr-code"
                          size={14}
                          color={MCONNECT_COLORS.navy}
                        />
                        <Text style={styles.downloadQrText}>
                          Generate Business QR
                        </Text>
                      </Pressable>
                    </>
                  )}
                </View>
              ) : null}

              <Pressable
                onPress={() => handleToggleQr(shop.id)}
                style={styles.toggleQrBtn}
              >
                <Ionicons
                  name="qr-code-outline"
                  size={15}
                  color={MCONNECT_COLORS.gold}
                />
                <Text style={styles.toggleQrText}>
                  {showQr ? "Hide Business QR" : "Show / Manage Business QR"}
                </Text>
              </Pressable>

              <View style={styles.manageRow}>
                <Pressable
                  onPress={() => openBusinessModal(shop)}
                  style={styles.editBtn}
                >
                  <Ionicons name="create-outline" size={14} color="#334155" />
                  <Text style={styles.editText}>Edit</Text>
                </Pressable>

                <Pressable
                  onPress={() =>
                    router.push({
                      pathname: "/scan-alerts",
                      params: { businessId: shop.id },
                    })
                  }
                  style={styles.editBtn}
                >
                  <Ionicons
                    name="analytics-outline"
                    size={14}
                    color={MCONNECT_COLORS.navy}
                  />
                  <Text style={styles.editText}>Alerts</Text>
                </Pressable>

                <Pressable
                  onPress={() => handleConfirmArchive(shop)}
                  style={styles.deleteBtn}
                >
                  <Ionicons
                    name="archive-outline"
                    size={14}
                    color={MCONNECT_COLORS.danger}
                  />
                  <Text style={styles.deleteText}>Archive</Text>
                </Pressable>
              </View>
            </View>
          );
        }}
        ListEmptyComponent={
          <View style={styles.emptyCard}>
            <Ionicons name="storefront-outline" size={38} color="#CBD5E1" />
            <Text style={styles.emptyTitle}>
              Aapne abhi koi business register nahi kiya hai
            </Text>
            <Text style={styles.emptySub}>
              Apna business register karein aur Counter QR code generate karein.
            </Text>
            <Pressable
              onPress={() => openBusinessModal(null)}
              style={styles.emptyCta}
            >
              <Text style={styles.emptyCtaText}>+ Register My Business</Text>
            </Pressable>
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: MCONNECT_COLORS.surface },
  headerBar: {
    backgroundColor: MCONNECT_COLORS.white,
    borderBottomWidth: 1,
    borderBottomColor: MCONNECT_COLORS.border,
    paddingHorizontal: 14,
    paddingBottom: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: "#F8FAFC",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: MCONNECT_COLORS.border,
  },
  headerTitle: { fontSize: 17, fontWeight: "800", color: MCONNECT_COLORS.text },
  headerSub: { fontSize: 11.5, color: MCONNECT_COLORS.textMuted },
  addBtn: {
    backgroundColor: MCONNECT_COLORS.gold,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  addBtnText: { fontSize: 12, fontWeight: "800", color: MCONNECT_COLORS.navy },
  listContent: { padding: 14, gap: 12, paddingBottom: 32 },
  card: {
    backgroundColor: MCONNECT_COLORS.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: MCONNECT_COLORS.border,
    padding: 14,
    gap: 10,
  },
  cardTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 8,
  },
  shopName: { fontSize: 15.5, fontWeight: "800", color: MCONNECT_COLORS.text },
  shopMeta: { fontSize: 12, color: MCONNECT_COLORS.textMuted, marginTop: 1 },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  statusApproved: { backgroundColor: MCONNECT_COLORS.whatsappBg },
  statusPending: { backgroundColor: "#FEF3C7" },
  statusRejected: { backgroundColor: MCONNECT_COLORS.dangerBg },
  statusText: { fontSize: 10, fontWeight: "800", color: MCONNECT_COLORS.text },
  rejectedBanner: {
    backgroundColor: MCONNECT_COLORS.dangerBg,
    borderRadius: 10,
    padding: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  rejectedText: {
    flex: 1,
    fontSize: 11.5,
    color: MCONNECT_COLORS.danger,
    fontWeight: "600",
  },
  resubmitChip: {
    backgroundColor: MCONNECT_COLORS.navy,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  resubmitText: {
    fontSize: 11,
    fontWeight: "800",
    color: MCONNECT_COLORS.white,
  },
  infoRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  infoText: { fontSize: 12, color: MCONNECT_COLORS.textSecondary },
  mapLink: { fontSize: 12, fontWeight: "700", color: "#1D4ED8" },
  qrPreviewBox: {
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: MCONNECT_COLORS.border,
    borderRadius: 12,
    padding: 14,
    alignItems: "center",
    gap: 8,
  },
  qrIdText: {
    fontSize: 10.5,
    color: MCONNECT_COLORS.textMuted,
    textAlign: "center",
  },
  qrHint: {
    fontSize: 11.5,
    color: MCONNECT_COLORS.textSecondary,
    textAlign: "center",
  },
  qrBtnsRow: { flexDirection: "row", gap: 8 },
  downloadQrBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: MCONNECT_COLORS.gold,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 9,
  },
  downloadQrText: {
    fontSize: 12,
    fontWeight: "800",
    color: MCONNECT_COLORS.navy,
  },
  regenBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: MCONNECT_COLORS.dangerBg,
    borderWidth: 1,
    borderColor: MCONNECT_COLORS.dangerBorder,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 9,
  },
  regenText: {
    fontSize: 12,
    fontWeight: "700",
    color: MCONNECT_COLORS.danger,
  },
  toggleQrBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: MCONNECT_COLORS.navy,
    paddingVertical: 10,
    borderRadius: 10,
  },
  toggleQrText: {
    fontSize: 12.5,
    fontWeight: "800",
    color: MCONNECT_COLORS.gold,
  },
  manageRow: { flexDirection: "row", gap: 8 },
  editBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    borderWidth: 1,
    borderColor: MCONNECT_COLORS.border,
    paddingVertical: 8,
    borderRadius: 10,
  },
  editText: { fontSize: 12, fontWeight: "700", color: "#334155" },
  deleteBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    backgroundColor: MCONNECT_COLORS.dangerBg,
    borderWidth: 1,
    borderColor: MCONNECT_COLORS.dangerBorder,
    paddingVertical: 8,
    borderRadius: 10,
  },
  deleteText: {
    fontSize: 12,
    fontWeight: "700",
    color: MCONNECT_COLORS.danger,
  },
  emptyCard: {
    backgroundColor: MCONNECT_COLORS.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: MCONNECT_COLORS.border,
    padding: 28,
    alignItems: "center",
    gap: 10,
    marginTop: 20,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: MCONNECT_COLORS.text,
    textAlign: "center",
  },
  emptySub: {
    fontSize: 12.5,
    color: MCONNECT_COLORS.textMuted,
    textAlign: "center",
  },
  emptyCta: {
    backgroundColor: MCONNECT_COLORS.gold,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    marginTop: 4,
  },
  emptyCtaText: {
    fontSize: 12.5,
    fontWeight: "800",
    color: MCONNECT_COLORS.navy,
  },
});

import { Ionicons } from "@expo/vector-icons";
import React, { useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { INDORE_KSHETRAS, MCONNECT_COLORS } from "@/constants/mconnect";

export type DirectorySubView = "all" | "members" | "shops";

interface HeroSearchCardProps {
  query: string;
  onQueryChange: (q: string) => void;
  selectedKshetra: string;
  onKshetraChange: (k: string) => void;
  selectedCity?: string;
  onCityChange?: (c: string) => void;
  selectedState?: string;
  onStateChange?: (s: string) => void;
  selectedArea?: string;
  onAreaChange?: (a: string) => void;
  activeSubView?: DirectorySubView;
  onSubViewChange?: (view: DirectorySubView) => void;
  memberCount: number;
  shopCount: number;
  onJoinDirectory: () => void;
  onOpenScanner: () => void;
  showSubViewTabs?: boolean;
}

export default function HeroSearchCard({
  query,
  onQueryChange,
  selectedKshetra,
  onKshetraChange,
  selectedCity = "",
  onCityChange,
  selectedState = "",
  onStateChange,
  selectedArea = "",
  onAreaChange,
  activeSubView = "all",
  onSubViewChange,
  memberCount,
  shopCount,
  onJoinDirectory,
  onOpenScanner,
  showSubViewTabs = true,
}: HeroSearchCardProps) {
  const [kshetraModalOpen, setKshetraModalOpen] = useState(false);

  const locationFilterLabel = (() => {
    const parts = [selectedArea.trim(), selectedCity.trim(), selectedState.trim()].filter(Boolean);
    if (parts.length > 0) return parts.join(", ");
    if (selectedKshetra && selectedKshetra !== "All Kshetra") {
      return `Kshetra: ${selectedKshetra}`;
    }
    return "All Locations";
  })();

  const subTabs: { id: DirectorySubView; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
    { id: "all", label: `All (${memberCount + shopCount})`, icon: "grid-outline" },
    { id: "members", label: `Sadasya (${memberCount})`, icon: "people-outline" },
    { id: "shops", label: `Vyapar (${shopCount})`, icon: "storefront-outline" },
  ];

  return (
    <View style={styles.heroContainer}>
      {/* Full-width Community Eyebrow */}
      <View style={styles.eyebrowRow}>
        <Ionicons name="people" size={12} color={MCONNECT_COLORS.gold} />
        <Text numberOfLines={1} style={styles.eyebrowText}>
          ALL INDIA MAHESHWARI SAMAJ · INDORE DIRECTORY
        </Text>
      </View>

      {/* Brand + Quick Buttons */}
      <View style={styles.headerRow}>
        <View style={styles.titleBlock}>
          <Text style={styles.heroTitle}>MConnect</Text>
          <Text style={styles.heroSubtitle}>
            MConnect card &amp; Communication
          </Text>
        </View>

        <View style={styles.quickActions}>
          <Pressable onPress={onJoinDirectory} style={styles.joinBtn}>
            <Ionicons
              name="person-add-outline"
              size={14}
              color={MCONNECT_COLORS.white}
            />
            <Text style={styles.joinText}>+ Join</Text>
          </Pressable>
          <Pressable onPress={onOpenScanner} style={styles.scanBtn}>
            <Ionicons name="qr-code" size={14} color={MCONNECT_COLORS.navy} />
            <Text style={styles.scanText}>Scan QR</Text>
          </Pressable>
        </View>
      </View>

      {/* Search Input Card */}
      <View style={styles.searchCard}>
        <View style={styles.searchInputRow}>
          <Ionicons name="search" size={18} color={MCONNECT_COLORS.goldDark} />
          <TextInput
            value={query}
            onChangeText={onQueryChange}
            placeholder="Naam, Member ID (MC-...), Gotra ya Business..."
            placeholderTextColor="#94A3B8"
            style={styles.searchInput}
            returnKeyType="search"
          />
          {query.length > 0 ? (
            <Pressable
              onPress={() => onQueryChange("")}
              hitSlop={8}
              style={styles.clearBtn}
            >
              <Ionicons name="close-circle" size={18} color="#94A3B8" />
            </Pressable>
          ) : null}
        </View>

        <Pressable
          onPress={() => setKshetraModalOpen(true)}
          style={styles.kshetraTrigger}
        >
          <View style={styles.kshetraLeft}>
            <Ionicons name="location-outline" size={15} color="#64748B" />
            <Text numberOfLines={1} style={styles.kshetraValue}>
              {locationFilterLabel}
            </Text>
          </View>
          <Ionicons name="chevron-down" size={16} color="#64748B" />
        </Pressable>
      </View>

      {/* Sub-View Tabs */}
      {showSubViewTabs && onSubViewChange ? (
        <View style={styles.tabsRow}>
          {subTabs.map((tab) => {
            const active = activeSubView === tab.id;
            return (
              <Pressable
                key={tab.id}
                onPress={() => onSubViewChange(tab.id)}
                style={[
                  styles.subTab,
                  active ? styles.subTabActive : styles.subTabInactive,
                ]}
              >
                <Ionicons
                  name={tab.icon}
                  size={14}
                  color={active ? MCONNECT_COLORS.navy : "#E2E8F0"}
                />
                <Text
                  style={[
                    styles.subTabText,
                    active
                      ? styles.subTabTextActive
                      : styles.subTabTextInactive,
                  ]}
                >
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}

      <Text style={styles.metaCaption}>
        City, Area &amp; Legacy Kshetra Filtering · Verified Sadasya
      </Text>

      {/* Location + Legacy Kshetra Filter Modal */}
      <Modal
        visible={kshetraModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setKshetraModalOpen(false)}
      >
        <Pressable
          style={styles.modalOverlay}
          onPress={() => setKshetraModalOpen(false)}
        >
          <Pressable style={styles.modalSheet} onPress={() => {}}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Filter by Location</Text>
              <Pressable onPress={() => setKshetraModalOpen(false)}>
                <Ionicons name="close" size={22} color={MCONNECT_COLORS.text} />
              </Pressable>
            </View>
            <ScrollView
              keyboardShouldPersistTaps="handled"
              style={styles.modalList}
            >
              {onCityChange && onStateChange && onAreaChange ? (
                <View style={{ padding: 14, gap: 10 }}>
                  <View>
                    <Text style={{ fontSize: 11.5, fontWeight: "700", color: "#334155", marginBottom: 4 }}>
                      City
                    </Text>
                    <TextInput
                      value={selectedCity}
                      onChangeText={onCityChange}
                      placeholder="e.g. Indore"
                      placeholderTextColor="#94A3B8"
                      style={{
                        borderWidth: 1,
                        borderColor: MCONNECT_COLORS.border,
                        borderRadius: 10,
                        paddingHorizontal: 11,
                        paddingVertical: 8,
                        fontSize: 13.5,
                        color: MCONNECT_COLORS.text,
                      }}
                    />
                  </View>
                  <View style={{ flexDirection: "row", gap: 8 }}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 11.5, fontWeight: "700", color: "#334155", marginBottom: 4 }}>
                        State
                      </Text>
                      <TextInput
                        value={selectedState}
                        onChangeText={onStateChange}
                        placeholder="e.g. MP"
                        placeholderTextColor="#94A3B8"
                        style={{
                          borderWidth: 1,
                          borderColor: MCONNECT_COLORS.border,
                          borderRadius: 10,
                          paddingHorizontal: 11,
                          paddingVertical: 8,
                          fontSize: 13.5,
                          color: MCONNECT_COLORS.text,
                        }}
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 11.5, fontWeight: "700", color: "#334155", marginBottom: 4 }}>
                        Area
                      </Text>
                      <TextInput
                        value={selectedArea}
                        onChangeText={onAreaChange}
                        placeholder="e.g. Annapurna"
                        placeholderTextColor="#94A3B8"
                        style={{
                          borderWidth: 1,
                          borderColor: MCONNECT_COLORS.border,
                          borderRadius: 10,
                          paddingHorizontal: 11,
                          paddingVertical: 8,
                          fontSize: 13.5,
                          color: MCONNECT_COLORS.text,
                        }}
                      />
                    </View>
                  </View>
                  <Pressable
                    onPress={() => {
                      onCityChange("");
                      onStateChange("");
                      onAreaChange("");
                      onKshetraChange("All Kshetra");
                    }}
                    style={{
                      alignSelf: "flex-start",
                      paddingVertical: 4,
                      paddingHorizontal: 2,
                    }}
                  >
                    <Text style={{ fontSize: 11.5, fontWeight: "700", color: "#B91C1C" }}>
                      Clear all location filters
                    </Text>
                  </Pressable>
                  <Text style={{ fontSize: 10.5, fontWeight: "800", color: "#64748B", marginTop: 4, letterSpacing: 0.5 }}>
                    LEGACY INDORE KSHETRA
                  </Text>
                </View>
              ) : null}
              {INDORE_KSHETRAS.map((k) => {
                const selected = selectedKshetra === k;
                return (
                  <Pressable
                    key={k}
                    onPress={() => {
                      onKshetraChange(k);
                      setKshetraModalOpen(false);
                    }}
                    style={[
                      styles.kshetraOption,
                      selected && styles.kshetraOptionActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.kshetraOptionText,
                        selected && styles.kshetraOptionTextActive,
                      ]}
                    >
                      {k}
                    </Text>
                    {selected ? (
                      <Ionicons
                        name="checkmark-circle"
                        size={18}
                        color={MCONNECT_COLORS.goldDark}
                      />
                    ) : null}
                  </Pressable>
                );
              })}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  heroContainer: {
    backgroundColor: MCONNECT_COLORS.navy,
    paddingHorizontal: 14,
    paddingTop: 14,
    paddingBottom: 16,
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
    marginTop: 4,
  },
  titleBlock: {
    flex: 1,
  },
  eyebrowRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  eyebrowText: {
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.6,
    color: MCONNECT_COLORS.gold,
  },
  heroTitle: {
    fontSize: 24,
    fontWeight: "900",
    color: MCONNECT_COLORS.white,
    marginTop: 2,
  },
  heroSubtitle: {
    fontSize: 12,
    color: "#CBD5E1",
  },
  quickActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  joinBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "rgba(255,255,255,0.12)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.18)",
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
  },
  joinText: {
    fontSize: 12,
    fontWeight: "700",
    color: MCONNECT_COLORS.white,
  },
  scanBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: MCONNECT_COLORS.gold,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
  },
  scanText: {
    fontSize: 12,
    fontWeight: "800",
    color: MCONNECT_COLORS.navy,
  },
  searchCard: {
    marginTop: 12,
    backgroundColor: MCONNECT_COLORS.white,
    borderRadius: 14,
    overflow: "hidden",
  },
  searchInputRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 4,
    gap: 8,
    borderBottomWidth: 1,
    borderBottomColor: "#F1F5F9",
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    color: MCONNECT_COLORS.text,
    paddingVertical: 8,
  },
  clearBtn: {
    padding: 2,
  },
  kshetraTrigger: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 12,
    paddingVertical: 9,
    backgroundColor: "#F8FAFC",
  },
  kshetraLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  kshetraValue: {
    fontSize: 13,
    fontWeight: "600",
    color: "#334155",
  },
  tabsRow: {
    flexDirection: "row",
    gap: 8,
    marginTop: 12,
  },
  subTab: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    paddingVertical: 8,
    paddingHorizontal: 6,
    borderRadius: 10,
  },
  subTabActive: {
    backgroundColor: MCONNECT_COLORS.gold,
  },
  subTabInactive: {
    backgroundColor: "rgba(255,255,255,0.1)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
  },
  subTabText: {
    fontSize: 11.5,
  },
  subTabTextActive: {
    fontWeight: "800",
    color: MCONNECT_COLORS.navy,
  },
  subTabTextInactive: {
    fontWeight: "600",
    color: "#E2E8F0",
  },
  metaCaption: {
    marginTop: 10,
    fontSize: 11,
    color: "#94A3B8",
    fontWeight: "500",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(2, 6, 23, 0.55)",
    justifyContent: "center",
    padding: 20,
  },
  modalSheet: {
    backgroundColor: MCONNECT_COLORS.white,
    borderRadius: 16,
    maxHeight: "70%",
    overflow: "hidden",
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: MCONNECT_COLORS.border,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: MCONNECT_COLORS.text,
  },
  modalList: {
    padding: 8,
  },
  kshetraOption: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 10,
  },
  kshetraOptionActive: {
    backgroundColor: "#FEF3C7",
  },
  kshetraOptionText: {
    fontSize: 14,
    fontWeight: "600",
    color: MCONNECT_COLORS.text,
  },
  kshetraOptionTextActive: {
    fontWeight: "800",
    color: MCONNECT_COLORS.navy,
  },
});

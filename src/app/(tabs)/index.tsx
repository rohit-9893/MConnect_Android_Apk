import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import React, { useCallback, useDeferredValue, useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from "react-native";
import CategoryFilterBar from "@/components/directory/CategoryFilterBar";
import HeroSearchCard, {
  type DirectorySubView,
} from "@/components/directory/HeroSearchCard";
import MemberCard from "@/components/directory/MemberCard";
import ShopCard from "@/components/directory/ShopCard";
import MConnectTopBar from "@/components/layout/MConnectTopBar";
import { MCONNECT_COLORS } from "@/constants/mconnect";
import { useDirectoryFilters, useMConnect } from "@/context/MConnectContext";
import { useDirectoryFilter } from "@/hooks/useDirectoryFilter";
import type { Member, Shop } from "@/types/mconnect";

type ListEntry =
  | { kind: "member-header"; id: string }
  | { kind: "member-empty"; id: string }
  | { kind: "member"; id: string; item: Member }
  | { kind: "shop-header"; id: string }
  | { kind: "shop-empty"; id: string }
  | { kind: "shop"; id: string; item: Shop };

export default function DirectoryScreen() {
  const {
    members,
    shops,
    isLoadingDirectory,
    directoryError,
    isAuthenticated,
    ownProfile,
    refreshDirectory,
    refreshOwnAccount,
    isBusinessOwnedByUser,
    archiveBusiness,
    setSelectedCardMemberId,
    openAuthModal,
    openProfileModal,
    openBusinessModal,
    openMemberDetail,
    openShopDetail,
  } = useMConnect();

  const {
    searchQuery,
    setSearchQuery,
    selectedKshetra,
    setSelectedKshetra,
    selectedCity,
    setSelectedCity,
    selectedState,
    setSelectedState,
    selectedArea,
    setSelectedArea,
    selectedCategory,
    setSelectedCategory,
    resetFilters,
  } = useDirectoryFilters();

  const [subView, setSubView] = useState<DirectorySubView>("all");
  const deferredQuery = useDeferredValue(searchQuery);

  const locationFilters = useMemo(
    () => ({
      city: selectedCity,
      state: selectedState,
      area: selectedArea,
    }),
    [selectedCity, selectedState, selectedArea]
  );

  const filteredMembers = useDirectoryFilter(
    members,
    deferredQuery,
    selectedKshetra,
    selectedCategory,
    locationFilters
  );

  const filteredShops = useDirectoryFilter(
    shops,
    deferredQuery,
    selectedKshetra,
    selectedCategory,
    locationFilters
  );

  const handleJoinDirectory = useCallback(() => {
    openProfileModal(null);
  }, [openProfileModal]);

  const handleRegisterBusiness = useCallback(() => {
    openBusinessModal(null);
  }, [openBusinessModal]);

  const handleViewCard = useCallback(
    (memberId: string) => {
      setSelectedCardMemberId(memberId);
      router.push("/(tabs)/card");
    },
    [setSelectedCardMemberId]
  );

  const handleEditShop = useCallback(
    (shop: Shop) => {
      openBusinessModal(shop);
    },
    [openBusinessModal]
  );

  const shopsById = useMemo(() => {
    const map = new Map<string, Shop>();
    for (const s of shops) {
      map.set(s.id, s);
    }
    return map;
  }, [shops]);

  const handlePullRefresh = useCallback(() => {
    Promise.all([
      refreshDirectory(),
      isAuthenticated ? refreshOwnAccount().catch(() => {}) : Promise.resolve(),
    ]).catch(() => {});
  }, [isAuthenticated, refreshDirectory, refreshOwnAccount]);

  const handleArchiveShop = useCallback(
    (shopId: string) => {
      archiveBusiness(shopId).catch(() => {});
    },
    [archiveBusiness]
  );

  const listEntries = useMemo<ListEntry[]>(() => {
    const rows: ListEntry[] = [];
    const showMembers = subView === "all" || subView === "members";
    const showShops = subView === "all" || subView === "shops";

    if (showMembers) {
      rows.push({ kind: "member-header", id: "header-members" });
      if (filteredMembers.length === 0) {
        rows.push({ kind: "member-empty", id: "empty-members" });
      } else {
        filteredMembers.forEach((m) =>
          rows.push({ kind: "member", id: `m-${m.id}`, item: m })
        );
      }
    }

    if (showShops) {
      rows.push({ kind: "shop-header", id: "header-shops" });
      if (filteredShops.length === 0) {
        rows.push({ kind: "shop-empty", id: "empty-shops" });
      } else {
        filteredShops.forEach((s) =>
          rows.push({ kind: "shop", id: `s-${s.id}`, item: s })
        );
      }
    }

    return rows;
  }, [subView, filteredMembers, filteredShops]);

  const hasFilters =
    Boolean(searchQuery.trim()) ||
    Boolean(selectedCity.trim()) ||
    Boolean(selectedState.trim()) ||
    Boolean(selectedArea.trim()) ||
    selectedKshetra !== "All Kshetra" ||
    selectedCategory !== "All Categories";

  const renderEntry = useCallback(
    ({ item }: { item: ListEntry }) => {
      switch (item.kind) {
        case "member-header":
          return (
            <View style={styles.sectionBlock}>
              {isAuthenticated && ownProfile && ownProfile.approvalStatus !== "approved" ? (
                <Pressable
                  onPress={() => openProfileModal(ownProfile)}
                  style={styles.pendingBanner}
                >
                  <Ionicons
                    name={
                      ownProfile.approvalStatus === "rejected"
                        ? "alert-circle"
                        : "time-outline"
                    }
                    size={16}
                    color={
                      ownProfile.approvalStatus === "rejected"
                        ? MCONNECT_COLORS.danger
                        : MCONNECT_COLORS.goldDark
                    }
                  />
                  <Text style={styles.pendingBannerText}>
                    {ownProfile.approvalStatus === "rejected"
                      ? `Your profile was rejected${ownProfile.rejectionReason ? `: ${ownProfile.rejectionReason}` : ""}. Tap to edit & resubmit.`
                      : "Your Sadasya profile is pending Admin approval before appearing publicly."}
                  </Text>
                </Pressable>
              ) : null}

              <View style={styles.sectionHeaderRow}>
                <View style={styles.sectionHeaderText}>
                  <Text style={styles.sectionEyebrow}>
                    SAMAJ SADASYA DIRECTORY
                  </Text>
                  <Text style={styles.sectionTitle}>
                    Community Members ({filteredMembers.length})
                  </Text>
                  <Text style={styles.sectionSub}>
                    Naam, gotra ya mobile se search karein aur direct call ya
                    WhatsApp karein
                  </Text>
                </View>
                <Pressable
                  onPress={handleJoinDirectory}
                  style={styles.addMemberBtn}
                >
                  <Text style={styles.addMemberText}>
                    {ownProfile ? "My Profile" : "+ Join"}
                  </Text>
                </Pressable>
              </View>
            </View>
          );

        case "member-empty":
          return (
            <View style={styles.emptyCard}>
              {isLoadingDirectory ? (
                <>
                  <ActivityIndicator
                    size="small"
                    color={MCONNECT_COLORS.navy}
                  />
                  <Text style={styles.emptySub}>
                    Live directory load ho rahi hai...
                  </Text>
                </>
              ) : (
                <>
                  <Ionicons name="people-outline" size={34} color="#CBD5E1" />
                  <Text style={styles.emptyTitle}>
                    {hasFilters
                      ? "Koi matching member nahi mila"
                      : "Abhi koi approved member nahi mila"}
                  </Text>
                  <Text style={styles.emptySub}>
                    {hasFilters
                      ? "Filter change karein ya search clear karein."
                      : isAuthenticated
                      ? "Apna Sadasya profile complete karein (Admin approve hone ke baad directory mein dikhega)."
                      : "Email OTP se login karke apna Sadasya profile add karein."}
                  </Text>
                  <View style={styles.emptyBtns}>
                    {hasFilters ? (
                      <Pressable
                        onPress={resetFilters}
                        style={styles.resetFilterBtn}
                      >
                        <Text style={styles.resetFilterText}>
                          Reset Filters
                        </Text>
                      </Pressable>
                    ) : null}
                    <Pressable
                      onPress={
                        isAuthenticated
                          ? handleJoinDirectory
                          : () => openAuthModal()
                      }
                      style={styles.emptyPrimaryNavyBtn}
                    >
                      <Text style={styles.emptyPrimaryNavyText}>
                        {isAuthenticated
                          ? ownProfile
                            ? "Edit Profile"
                            : "+ Add Profile"
                          : "Login / Register"}
                      </Text>
                    </Pressable>
                  </View>
                </>
              )}
            </View>
          );

        case "member": {
          const memberLinkedShops = (item.item.linkedBusinesses || [])
            .map((summary) => shopsById.get(summary.id))
            .filter((s): s is Shop => Boolean(s));

          return (
            <View style={styles.cardInset}>
              <MemberCard
                member={item.item}
                linkedShops={memberLinkedShops}
                onViewCard={handleViewCard}
                onOpenDetail={openMemberDetail}
              />
            </View>
          );
        }

        case "shop-header":
          return (
            <View style={styles.sectionBlock}>
              <View style={styles.sectionHeaderRow}>
                <View style={styles.sectionHeaderText}>
                  <Text style={styles.sectionEyebrow}>
                    SAMAJ VYAPAR &amp; BUSINESSES
                  </Text>
                  <Text style={styles.sectionTitle}>
                    Community Businesses ({filteredShops.length})
                  </Text>
                  <Text style={styles.sectionSub}>
                    Approved Samaj businesses, products, aur QR profiles
                  </Text>
                </View>
                <Pressable
                  onPress={handleRegisterBusiness}
                  style={styles.addShopBtn}
                >
                  <Text style={styles.addShopText}>+ Shop</Text>
                </Pressable>
              </View>
            </View>
          );

        case "shop-empty":
          return (
            <View style={styles.emptyCard}>
              <Ionicons name="storefront-outline" size={34} color="#CBD5E1" />
              <Text style={styles.emptyTitle}>
                {hasFilters
                  ? "Koi matching business nahi mila"
                  : "Abhi koi approved business nahi mila"}
              </Text>
              <Text style={styles.emptySub}>
                Apna business register karein aur QR counter code generate
                karein.
              </Text>
              <View style={styles.emptyBtns}>
                {hasFilters ? (
                  <Pressable
                    onPress={resetFilters}
                    style={styles.resetFilterBtn}
                  >
                    <Text style={styles.resetFilterText}>Reset Filters</Text>
                  </Pressable>
                ) : null}
                <Pressable
                  onPress={handleRegisterBusiness}
                  style={styles.emptyPrimaryGoldBtn}
                >
                  <Text style={styles.emptyPrimaryGoldText}>
                    + Register Business
                  </Text>
                </Pressable>
              </View>
            </View>
          );

        case "shop":
          return (
            <View style={styles.cardInset}>
              <ShopCard
                shop={item.item}
                canManage={isBusinessOwnedByUser(item.item)}
                onEdit={handleEditShop}
                onArchive={handleArchiveShop}
                onOpenDetail={openShopDetail}
              />
            </View>
          );
      }
    },
    [
      isAuthenticated,
      ownProfile,
      isLoadingDirectory,
      filteredMembers.length,
      filteredShops.length,
      hasFilters,
      resetFilters,
      handleJoinDirectory,
      handleRegisterBusiness,
      handleViewCard,
      handleEditShop,
      handleArchiveShop,
      isBusinessOwnedByUser,
      openAuthModal,
      openProfileModal,
      openMemberDetail,
      openShopDetail,
      shopsById,
    ]
  );

  return (
    <View style={styles.screen}>
      <MConnectTopBar />

      {directoryError ? (
        <View style={styles.errorBanner}>
          <Ionicons
            name="cloud-offline-outline"
            size={16}
            color={MCONNECT_COLORS.danger}
          />
          <Text numberOfLines={2} style={styles.errorBannerText}>
            {directoryError}
          </Text>
          <Pressable onPress={refreshDirectory} style={styles.retryChip}>
            <Text style={styles.retryChipText}>Retry</Text>
          </Pressable>
        </View>
      ) : null}

      <FlatList
        data={listEntries}
        keyExtractor={(item) => item.id}
        renderItem={renderEntry}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={isLoadingDirectory}
            onRefresh={handlePullRefresh}
            tintColor={MCONNECT_COLORS.navy}
          />
        }
        ListHeaderComponent={
          <View>
            <HeroSearchCard
              query={searchQuery}
              onQueryChange={setSearchQuery}
              selectedKshetra={selectedKshetra}
              onKshetraChange={setSelectedKshetra}
              selectedCity={selectedCity}
              onCityChange={setSelectedCity}
              selectedState={selectedState}
              onStateChange={setSelectedState}
              selectedArea={selectedArea}
              onAreaChange={setSelectedArea}
              activeSubView={subView}
              onSubViewChange={setSubView}
              memberCount={filteredMembers.length}
              shopCount={filteredShops.length}
              onJoinDirectory={handleJoinDirectory}
              onOpenScanner={() => router.push("/(tabs)/scanner")}
            />
            <CategoryFilterBar
              selectedCategory={selectedCategory}
              onCategoryChange={setSelectedCategory}
            />
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: MCONNECT_COLORS.surface,
  },
  listContent: {
    paddingBottom: 24,
  },
  errorBanner: {
    backgroundColor: MCONNECT_COLORS.dangerBg,
    borderBottomWidth: 1,
    borderBottomColor: MCONNECT_COLORS.dangerBorder,
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  errorBannerText: {
    flex: 1,
    fontSize: 12,
    fontWeight: "600",
    color: MCONNECT_COLORS.danger,
  },
  retryChip: {
    backgroundColor: MCONNECT_COLORS.white,
    borderWidth: 1,
    borderColor: MCONNECT_COLORS.dangerBorder,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  retryChipText: {
    fontSize: 11.5,
    fontWeight: "800",
    color: MCONNECT_COLORS.danger,
  },
  pendingBanner: {
    backgroundColor: "#FFFBEB",
    borderWidth: 1,
    borderColor: MCONNECT_COLORS.goldBorder,
    borderRadius: 12,
    padding: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 12,
  },
  pendingBannerText: {
    flex: 1,
    fontSize: 12,
    fontWeight: "600",
    color: "#78350F",
    lineHeight: 17,
  },
  sectionBlock: {
    paddingHorizontal: 14,
    paddingTop: 18,
    paddingBottom: 10,
  },
  sectionHeaderRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 10,
  },
  sectionHeaderText: {
    flex: 1,
  },
  sectionEyebrow: {
    fontSize: 10.5,
    fontWeight: "800",
    color: MCONNECT_COLORS.goldDark,
    letterSpacing: 0.7,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: "900",
    color: MCONNECT_COLORS.text,
    marginTop: 2,
  },
  sectionSub: {
    fontSize: 12,
    color: MCONNECT_COLORS.textMuted,
    marginTop: 2,
    lineHeight: 17,
  },
  addMemberBtn: {
    backgroundColor: MCONNECT_COLORS.navy,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  addMemberText: {
    fontSize: 12,
    fontWeight: "800",
    color: MCONNECT_COLORS.white,
  },
  addShopBtn: {
    backgroundColor: MCONNECT_COLORS.gold,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  addShopText: {
    fontSize: 12,
    fontWeight: "800",
    color: MCONNECT_COLORS.navy,
  },
  cardInset: {
    paddingHorizontal: 14,
  },
  emptyCard: {
    marginHorizontal: 14,
    backgroundColor: MCONNECT_COLORS.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: MCONNECT_COLORS.border,
    padding: 24,
    alignItems: "center",
    gap: 8,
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
    lineHeight: 18,
  },
  emptyBtns: {
    flexDirection: "row",
    gap: 8,
    marginTop: 6,
  },
  resetFilterBtn: {
    backgroundColor: "#F1F5F9",
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
  },
  resetFilterText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#334155",
  },
  emptyPrimaryNavyBtn: {
    backgroundColor: MCONNECT_COLORS.navy,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 10,
  },
  emptyPrimaryNavyText: {
    fontSize: 12,
    fontWeight: "800",
    color: MCONNECT_COLORS.white,
  },
  emptyPrimaryGoldBtn: {
    backgroundColor: MCONNECT_COLORS.gold,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 10,
  },
  emptyPrimaryGoldText: {
    fontSize: 12,
    fontWeight: "800",
    color: MCONNECT_COLORS.navy,
  },
});

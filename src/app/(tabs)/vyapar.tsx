import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import React, { useCallback, useDeferredValue } from "react";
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
import HeroSearchCard from "@/components/directory/HeroSearchCard";
import ShopCard from "@/components/directory/ShopCard";
import MConnectTopBar from "@/components/layout/MConnectTopBar";
import { MCONNECT_COLORS } from "@/constants/mconnect";
import { useDirectoryFilters, useMConnect } from "@/context/MConnectContext";
import { useDirectoryFilter } from "@/hooks/useDirectoryFilter";
import type { Shop } from "@/types/mconnect";

export default function VyaparScreen() {
  const {
    members,
    shops,
    isAuthenticated,
    isLoadingDirectory,
    directoryError,
    refreshDirectory,
    refreshOwnAccount,
    isBusinessOwnedByUser,
    archiveBusiness,
    openProfileModal,
    openBusinessModal,
    openShopDetail,
  } = useMConnect();

  const handlePullRefresh = useCallback(() => {
    Promise.all([
      refreshDirectory(),
      isAuthenticated ? refreshOwnAccount().catch(() => {}) : Promise.resolve(),
    ]).catch(() => {});
  }, [isAuthenticated, refreshDirectory, refreshOwnAccount]);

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

  const deferredQuery = useDeferredValue(searchQuery);

  const filteredShops = useDirectoryFilter(
    shops,
    deferredQuery,
    selectedKshetra,
    selectedCategory,
    {
      city: selectedCity,
      state: selectedState,
      area: selectedArea,
    }
  );

  const handleRegisterShop = useCallback(() => {
    openBusinessModal(null);
  }, [openBusinessModal]);

  const handleEditShop = useCallback(
    (shop: Shop) => {
      openBusinessModal(shop);
    },
    [openBusinessModal]
  );

  const handleArchiveShop = useCallback(
    (shopId: string) => {
      archiveBusiness(shopId).catch(() => {});
    },
    [archiveBusiness]
  );

  const hasFilters =
    Boolean(searchQuery.trim()) ||
    Boolean(selectedCity.trim()) ||
    Boolean(selectedState.trim()) ||
    Boolean(selectedArea.trim()) ||
    selectedKshetra !== "All Kshetra" ||
    selectedCategory !== "All Categories";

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
        data={filteredShops}
        keyExtractor={(item) => item.id}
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
        renderItem={({ item }) => (
          <View style={styles.cardInset}>
            <ShopCard
              shop={item}
              canManage={isBusinessOwnedByUser(item)}
              onEdit={handleEditShop}
              onArchive={handleArchiveShop}
              onOpenDetail={openShopDetail}
            />
          </View>
        )}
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
              memberCount={members.length}
              shopCount={filteredShops.length}
              showSubViewTabs={false}
              onJoinDirectory={() => openProfileModal(null)}
              onOpenScanner={() => router.push("/(tabs)/scanner")}
            />
            <CategoryFilterBar
              selectedCategory={selectedCategory}
              onCategoryChange={setSelectedCategory}
            />
            <View style={styles.headerBlock}>
              <Text style={styles.eyebrow}>
                SAMAJ VYAPAR &amp; VERIFIED BUSINESSES
              </Text>
              <View style={styles.titleRow}>
                <Text style={styles.title}>
                  Community Businesses ({filteredShops.length})
                </Text>
                <Pressable
                  onPress={handleRegisterShop}
                  style={styles.addShopBtn}
                >
                  <Text style={styles.addShopText}>+ Register</Text>
                </Pressable>
              </View>
            </View>
          </View>
        }
        ListEmptyComponent={
          <View style={styles.emptyCard}>
            {isLoadingDirectory ? (
              <>
                <ActivityIndicator size="small" color={MCONNECT_COLORS.navy} />
                <Text style={styles.emptySub}>
                  Businesses load ho rahe hain...
                </Text>
              </>
            ) : (
              <>
                <Ionicons
                  name="storefront-outline"
                  size={36}
                  color="#CBD5E1"
                />
                <Text style={styles.emptyTitle}>
                  {hasFilters
                    ? "Koi matching business nahi mila"
                    : "Abhi koi approved business nahi hai"}
                </Text>
                <Text style={styles.emptySub}>
                  {hasFilters
                    ? "Kshetra, Category ya search query change karke dekhein."
                    : "Apna business register karein aur Counter QR generate karein."}
                </Text>
                <View style={styles.emptyBtns}>
                  {hasFilters ? (
                    <Pressable onPress={resetFilters} style={styles.resetBtn}>
                      <Text style={styles.resetText}>Reset Filters</Text>
                    </Pressable>
                  ) : null}
                  <Pressable
                    onPress={handleRegisterShop}
                    style={styles.registerCta}
                  >
                    <Text style={styles.registerCtaText}>
                      + Register Business
                    </Text>
                  </Pressable>
                </View>
              </>
            )}
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: MCONNECT_COLORS.surface },
  listContent: { paddingBottom: 24 },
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
  headerBlock: {
    paddingHorizontal: 14,
    paddingTop: 18,
    paddingBottom: 12,
  },
  eyebrow: {
    fontSize: 10.5,
    fontWeight: "800",
    color: MCONNECT_COLORS.goldDark,
    letterSpacing: 0.7,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 4,
    gap: 10,
  },
  title: {
    fontSize: 20,
    fontWeight: "900",
    color: MCONNECT_COLORS.text,
    flex: 1,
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
  cardInset: { paddingHorizontal: 14 },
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
  },
  emptyBtns: { flexDirection: "row", gap: 8, marginTop: 6 },
  resetBtn: {
    backgroundColor: "#F1F5F9",
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
  },
  resetText: { fontSize: 12, fontWeight: "700", color: "#334155" },
  registerCta: {
    backgroundColor: MCONNECT_COLORS.gold,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 10,
  },
  registerCtaText: {
    fontSize: 12,
    fontWeight: "800",
    color: MCONNECT_COLORS.navy,
  },
});

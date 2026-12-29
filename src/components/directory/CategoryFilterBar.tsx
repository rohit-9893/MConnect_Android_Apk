import React, { memo } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { BUSINESS_CATEGORIES, MCONNECT_COLORS } from "@/constants/mconnect";

interface CategoryFilterBarProps {
  selectedCategory: string;
  onCategoryChange: (category: string) => void;
}

function CategoryFilterBar({
  selectedCategory,
  onCategoryChange,
}: CategoryFilterBarProps) {
  return (
    <View style={styles.container}>
      <Text style={styles.label}>CATEGORY</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {BUSINESS_CATEGORIES.map((category) => {
          const active = selectedCategory === category;
          return (
            <Pressable
              key={category}
              onPress={() => onCategoryChange(category)}
              style={[
                styles.pill,
                active ? styles.pillActive : styles.pillInactive,
              ]}
            >
              <Text
                style={[
                  styles.pillText,
                  active ? styles.pillTextActive : styles.pillTextInactive,
                ]}
              >
                {category}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: MCONNECT_COLORS.white,
    marginHorizontal: 14,
    marginTop: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: MCONNECT_COLORS.border,
    paddingVertical: 10,
    paddingLeft: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  label: {
    fontSize: 10,
    fontWeight: "800",
    color: "#94A3B8",
    letterSpacing: 0.6,
  },
  scrollContent: {
    paddingRight: 12,
    gap: 8,
  },
  pill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
  },
  pillActive: {
    backgroundColor: MCONNECT_COLORS.navy,
  },
  pillInactive: {
    backgroundColor: "#F1F5F9",
  },
  pillText: {
    fontSize: 12,
  },
  pillTextActive: {
    color: MCONNECT_COLORS.white,
    fontWeight: "700",
  },
  pillTextInactive: {
    color: "#334155",
    fontWeight: "600",
  },
});

export default memo(CategoryFilterBar);

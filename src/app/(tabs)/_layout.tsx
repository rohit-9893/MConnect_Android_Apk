import { Ionicons } from "@expo/vector-icons";
import { Tabs } from "expo-router";
import { MCONNECT_COLORS } from "@/constants/mconnect";

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: MCONNECT_COLORS.navy,
        tabBarInactiveTintColor: MCONNECT_COLORS.textMuted,
        tabBarStyle: {
          backgroundColor: MCONNECT_COLORS.white,
          borderTopColor: MCONNECT_COLORS.border,
          height: 64,
          paddingBottom: 8,
          paddingTop: 6,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: "600",
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Directory",
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? "grid" : "grid-outline"}
              size={22}
              color={typeof color === "string" ? color : MCONNECT_COLORS.navy}
            />
          ),
        }}
      />

      <Tabs.Screen
        name="vyapar"
        options={{
          title: "Vyapar",
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? "storefront" : "storefront-outline"}
              size={22}
              color={typeof color === "string" ? color : MCONNECT_COLORS.navy}
            />
          ),
        }}
      />

      <Tabs.Screen
        name="card"
        options={{
          title: "My Card",
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? "card" : "card-outline"}
              size={22}
              color={typeof color === "string" ? color : MCONNECT_COLORS.navy}
            />
          ),
        }}
      />

      <Tabs.Screen
        name="scanner"
        options={{
          title: "Scan QR",
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? "qr-code" : "qr-code-outline"}
              size={22}
              color={typeof color === "string" ? color : MCONNECT_COLORS.navy}
            />
          ),
        }}
      />

      <Tabs.Screen
        name="portal"
        options={{
          title: "Portal",
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? "person-circle" : "person-circle-outline"}
              size={23}
              color={typeof color === "string" ? color : MCONNECT_COLORS.navy}
            />
          ),
        }}
      />
    </Tabs>
  );
}

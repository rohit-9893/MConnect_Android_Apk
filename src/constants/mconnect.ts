import type { CardThemeConfig, CardThemeId } from "@/types/mconnect";

export const MCONNECT_COLORS = {
  navy: "#0B1536",
  navyLight: "#132252",
  navySoft: "#1A2B66",
  gold: "#F5B800",
  goldDark: "#D99B00",
  goldSoft: "#FEF3C7",
  goldBorder: "#FDE68A",
  surface: "#F8FAFC",
  white: "#FFFFFF",
  border: "#E2E8F0",
  text: "#0F172A",
  textSecondary: "#475569",
  textMuted: "#64748B",
  whatsapp: "#059669",
  whatsappBg: "#ECFDF5",
  whatsappBorder: "#A7F3D0",
  danger: "#DC2626",
  dangerBg: "#FEF2F2",
  dangerBorder: "#FECACA",
  blueInfo: "#2563EB",
} as const;

export const INDORE_KSHETRAS = [
  "All Kshetra",
  "Annapurna",
  "Balaji",
  "Bijasan",
  "Dakshin",
  "Hiway",
  "Madhya",
  "Meghdoot",
  "Poorvi",
  "Sanyogeetaganj",
] as const;

export const BUSINESS_CATEGORIES = [
  "All Categories",
  "Textiles & Garments",
  "Jewellery & Gems",
  "Hardware & Building",
  "Electronics & IT",
  "Grocery & Dry Fruits",
  "Healthcare & Pharma",
  "Food, Sweets & Cafe",
  "Professional Services",
  "Automobile & Transport",
  "General Retail & Others",
] as const;

export const CARD_THEMES: Record<CardThemeId, CardThemeConfig> = {
  "royal-gold-navy": {
    id: "royal-gold-navy",
    name: "Royal Gold & Navy",
    bgPrimary: "#0A1332",
    bgSecondary: "#132252",
    borderColor: "rgba(251, 191, 36, 0.45)",
    accentColor: "#FBBF24",
    tagBg: "rgba(255, 255, 255, 0.12)",
    tagText: "#F1F5F9",
  },
  "heritage-maroon": {
    id: "heritage-maroon",
    name: "Heritage Maroon",
    bgPrimary: "#3A0914",
    bgSecondary: "#5B1022",
    borderColor: "rgba(252, 211, 77, 0.45)",
    accentColor: "#FCD34D",
    tagBg: "rgba(255, 255, 255, 0.12)",
    tagText: "#FFF1F2",
  },
  "emerald-green": {
    id: "emerald-green",
    name: "Emerald Green",
    bgPrimary: "#052E24",
    bgSecondary: "#0A4A3A",
    borderColor: "rgba(110, 231, 183, 0.4)",
    accentColor: "#FCD34D",
    tagBg: "rgba(255, 255, 255, 0.12)",
    tagText: "#ECFDF5",
  },
  "onyx-titanium": {
    id: "onyx-titanium",
    name: "Onyx Titanium",
    bgPrimary: "#121418",
    bgSecondary: "#22262E",
    borderColor: "rgba(148, 163, 184, 0.4)",
    accentColor: "#FBBF24",
    tagBg: "rgba(255, 255, 255, 0.12)",
    tagText: "#F1F5F9",
  },
};

export const BUSINESS_HOURS_PRESETS = [
  "10:00 AM – 8:30 PM (Mon–Sat)",
  "10:30 AM – 9:00 PM (All Days)",
  "9:00 AM – 9:00 PM (All Days)",
  "10:00 AM – 7:00 PM (Mon–Fri)",
] as const;

import { Alert, Linking } from "react-native";
import * as Clipboard from "expo-clipboard";
import { formatIndianMobileDisplay } from "@/utils/cardPrivacy";

export const formatIndianMobile = formatIndianMobileDisplay;

export function normalizeIndianPhone(mobile = ""): string {
  const digits = String(mobile).replace(/\D/g, "");
  return digits.length === 10 ? `91${digits}` : digits;
}

export function buildWhatsappLink(mobile = "", message = ""): string {
  const phone = normalizeIndianPhone(mobile);
  const encodedMessage = encodeURIComponent(
    message || "Jai Mahesh! Connecting with you via MConnect Indore Directory."
  );
  return phone
    ? `https://wa.me/${phone}?text=${encodedMessage}`
    : `https://wa.me/?text=${encodedMessage}`;
}

export async function callPhoneNumber(mobile?: string): Promise<void> {
  const digits = String(mobile || "").replace(/\D/g, "");
  if (!digits) {
    Alert.alert("Phone Unavailable", "Valid mobile number nahi mila.");
    return;
  }
  const url = `tel:${digits}`;
  try {
    await Linking.openURL(url);
  } catch {
    Alert.alert("Unable to Call", `Please dial ${digits} manually.`);
  }
}

export async function openWhatsAppChat(
  mobile?: string,
  message?: string
): Promise<void> {
  const url = buildWhatsappLink(mobile, message);
  try {
    await Linking.openURL(url);
  } catch {
    Alert.alert(
      "WhatsApp Unavailable",
      "WhatsApp open nahi ho paaya. Please check karein ki WhatsApp installed hai."
    );
  }
}

export async function openMapsLocation(
  mapUrl?: string,
  fallbackAddress?: string
): Promise<void> {
  const trimmed = String(mapUrl || "").trim();
  const targetUrl =
    trimmed.startsWith("http://") || trimmed.startsWith("https://")
      ? trimmed
      : `https://maps.google.com/?q=${encodeURIComponent(
          fallbackAddress || "Indore, Madhya Pradesh"
        )}`;

  try {
    await Linking.openURL(targetUrl);
  } catch {
    Alert.alert("Maps Error", "Google Maps link open nahi ho paaya.");
  }
}

export async function openWebsiteUrl(url?: string): Promise<void> {
  const trimmed = String(url || "").trim();
  if (!trimmed) return;
  const safeUrl =
    trimmed.startsWith("http://") || trimmed.startsWith("https://")
      ? trimmed
      : `https://${trimmed}`;

  try {
    await Linking.openURL(safeUrl);
  } catch {
    Alert.alert("Link Error", "Website URL open nahi ho paaya.");
  }
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    await Clipboard.setStringAsync(text);
    return true;
  } catch {
    return false;
  }
}

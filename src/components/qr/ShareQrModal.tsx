import { Ionicons } from "@expo/vector-icons";
import React, { useRef, useState } from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import QRCode from "react-native-qrcode-svg";
import { MCONNECT_COLORS } from "@/constants/mconnect";
import type { Member, Shop } from "@/types/mconnect";
import { copyTextToClipboard } from "@/utils/linking";
import { formatCoarseLocationLabel } from "@/utils/location";
import { shareQrSvgAsPng } from "@/utils/qrShare";
import { buildCardShareMessage, generateVcfContent } from "@/utils/vcf";

interface ShareQrModalProps {
  visible: boolean;
  onClose: () => void;
  member: Member;
  linkedBusiness?: Shop | null;
}

export default function ShareQrModal({
  visible,
  onClose,
  member,
  linkedBusiness = null,
}: ShareQrModalProps) {
  const [copied, setCopied] = useState(false);
  const qrRef = useRef<{ toDataURL?: (cb: (data: string) => void) => void } | null>(
    null
  );

  const qrValue = generateVcfContent(member, linkedBusiness);

  const handleCopy = async () => {
    const ok = await copyTextToClipboard(
      buildCardShareMessage(member, linkedBusiness)
    );
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  const handleShareQrPng = () => {
    shareQrSvgAsPng(
      qrRef.current,
      `${member.name}-mconnect-qr`,
      `Share ${member.name}'s QR Code`
    );
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <Pressable style={styles.overlay} onPress={onClose}>
        <Pressable style={styles.sheet} onPress={() => {}}>
          <View style={styles.header}>
            <Text style={styles.title}>My Share QR</Text>
            <Pressable onPress={onClose} hitSlop={8}>
              <Ionicons name="close" size={22} color={MCONNECT_COLORS.text} />
            </Pressable>
          </View>

          <Text style={styles.subtitle}>
            Kisi bhi phone camera se scan karne par{" "}
            <Text style={styles.bold}>{member.name}</Text> ka contact direct save
            ho jayega.
          </Text>

          <View style={styles.qrFrame}>
            <QRCode
              value={qrValue}
              size={200}
              ecl="M"
              quietZone={8}
              getRef={(ref) => {
                qrRef.current = ref;
              }}
            />
            <Text style={styles.qrName}>{member.name.toUpperCase()}</Text>
            <Text style={styles.qrSub}>
              {[
                member.memberCode || member.abmmId || "",
                formatCoarseLocationLabel(member.location, member.kshetra),
              ]
                .filter(Boolean)
                .join(" · ") || "Verified MConnect Member"}
            </Text>
          </View>

          <View style={styles.buttonsRow}>
            <Pressable onPress={handleShareQrPng} style={styles.downloadBtn}>
              <Ionicons
                name="download-outline"
                size={16}
                color={MCONNECT_COLORS.navy}
              />
              <Text style={styles.downloadText}>Share / Save QR</Text>
            </Pressable>

            <Pressable onPress={handleCopy} style={styles.copyBtn}>
              <Ionicons
                name={copied ? "checkmark" : "copy-outline"}
                size={16}
                color={copied ? MCONNECT_COLORS.whatsapp : "#334155"}
              />
              <Text style={styles.copyText}>
                {copied ? "Copied!" : "Copy Info"}
              </Text>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(2, 6, 23, 0.6)",
    justifyContent: "center",
    padding: 20,
  },
  sheet: {
    backgroundColor: MCONNECT_COLORS.white,
    borderRadius: 20,
    padding: 20,
    alignItems: "center",
    gap: 14,
  },
  header: {
    width: "100%",
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderBottomWidth: 1,
    borderBottomColor: "#F1F5F9",
    paddingBottom: 10,
  },
  title: {
    fontSize: 17,
    fontWeight: "800",
    color: MCONNECT_COLORS.text,
  },
  subtitle: {
    fontSize: 12.5,
    color: MCONNECT_COLORS.textMuted,
    textAlign: "center",
    lineHeight: 18,
  },
  bold: {
    fontWeight: "700",
    color: MCONNECT_COLORS.text,
  },
  qrFrame: {
    backgroundColor: MCONNECT_COLORS.white,
    borderWidth: 1,
    borderColor: MCONNECT_COLORS.border,
    borderRadius: 18,
    padding: 16,
    alignItems: "center",
  },
  qrName: {
    marginTop: 10,
    fontSize: 12.5,
    fontWeight: "800",
    color: MCONNECT_COLORS.text,
    letterSpacing: 0.6,
  },
  qrSub: {
    fontSize: 11,
    color: MCONNECT_COLORS.textMuted,
    marginTop: 2,
  },
  buttonsRow: {
    width: "100%",
    flexDirection: "row",
    gap: 10,
    marginTop: 4,
  },
  downloadBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: MCONNECT_COLORS.gold,
    paddingVertical: 11,
    borderRadius: 12,
  },
  downloadText: {
    fontSize: 13,
    fontWeight: "800",
    color: MCONNECT_COLORS.navy,
  },
  copyBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: MCONNECT_COLORS.white,
    borderWidth: 1,
    borderColor: MCONNECT_COLORS.border,
    paddingVertical: 11,
    borderRadius: 12,
  },
  copyText: {
    fontSize: 13,
    fontWeight: "700",
    color: "#334155",
  },
});

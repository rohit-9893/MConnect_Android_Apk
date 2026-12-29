import { Alert, Share } from "react-native";
import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import type { Member, Shop } from "@/types/mconnect";
import {
  formatAllowlistedShareMessage,
  formatAllowlistedVcfContent,
} from "@/utils/cardPrivacy";

export function generateVcfContent(
  member: Partial<Member> = {},
  linkedBusiness?: Shop | null
): string {
  return formatAllowlistedVcfContent(member, linkedBusiness);
}

export function buildCardShareMessage(
  member: Partial<Member> = {},
  linkedBusiness?: Shop | null
): string {
  return formatAllowlistedShareMessage(member, linkedBusiness);
}

export async function saveOrShareVcf(
  member: Partial<Member>,
  linkedBusiness?: Shop | null
): Promise<void> {
  const content = generateVcfContent(member, linkedBusiness);
  const safeName = (member.name || "mconnect-contact")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-");

  try {
    const canShareFile = await Sharing.isAvailableAsync();
    if (canShareFile) {
      const vcfFile = new File(Paths.cache, `${safeName}.vcf`);
      vcfFile.create({ overwrite: true });
      await vcfFile.write(content);
      await Sharing.shareAsync(vcfFile.uri, {
        mimeType: "text/vcard",
        dialogTitle: `Save ${member.name || "Member"} Contact (.vcf)`,
        UTI: "public.vcard",
      });
      return;
    }

    await Share.share({
      title: `${member.name || "Member"} Contact`,
      message: buildCardShareMessage(member, linkedBusiness),
    });
  } catch {
    Alert.alert(
      "Contact Share Error",
      "Contact (.vcf) export nahi ho paaya. Please dubara try karein."
    );
  }
}

export async function shareCardDetails(
  member: Partial<Member>,
  linkedBusiness?: Shop | null
): Promise<void> {
  try {
    await Share.share({
      title: `${member.name || "MConnect"} — Digital Card`,
      message: buildCardShareMessage(member, linkedBusiness),
    });
  } catch {
    // User cancelled share sheet
  }
}

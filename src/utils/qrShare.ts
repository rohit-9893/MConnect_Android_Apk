import { Alert } from "react-native";
import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";

interface QrSvgRef {
  toDataURL?: (callback: (data: string) => void) => void;
}

function base64ToUint8Array(base64: string): Uint8Array {
  const clean = base64.replace(/^data:image\/\w+;base64,/, "").trim();
  const binary = globalThis.atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export async function shareQrSvgAsPng(
  svgRef: QrSvgRef | null,
  filePrefix = "mconnect-qr",
  dialogTitle = "Share MConnect QR Code"
): Promise<void> {
  if (!svgRef?.toDataURL) {
    Alert.alert("QR Unavailable", "QR code abhi ready nahi hai.");
    return;
  }

  svgRef.toDataURL(async (base64Data: string) => {
    try {
      const canShare = await Sharing.isAvailableAsync();
      if (!canShare) {
        Alert.alert(
          "Share Unavailable",
          "Is device par file sharing support nahi mila."
        );
        return;
      }

      const safeName = filePrefix.toLowerCase().replace(/[^a-z0-9]+/g, "-");
      const pngFile = new File(Paths.cache, `${safeName}.png`);
      pngFile.create({ overwrite: true });
      await pngFile.write(base64ToUint8Array(base64Data));

      await Sharing.shareAsync(pngFile.uri, {
        mimeType: "image/png",
        dialogTitle,
        UTI: "public.png",
      });
    } catch {
      Alert.alert(
        "Export Error",
        "QR image export nahi ho payi. Please dubara try karein."
      );
    }
  });
}

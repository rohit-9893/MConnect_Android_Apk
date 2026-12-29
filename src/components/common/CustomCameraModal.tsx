import type { BarcodeScanningResult } from "expo-camera";
import React from "react";
import { Modal } from "react-native";
import CustomCamera, {
  type CameraFacing,
  type CustomCameraMode,
} from "./CustomCamera";

interface CustomCameraModalProps {
  visible: boolean;
  initialFacing?: CameraFacing;
  mode?: CustomCameraMode;
  onCapture?: (uri: string) => void;
  onBarcodeScanned?: (result: BarcodeScanningResult) => void;
  secondaryActionLabel?: string;
  onSecondaryAction?: () => void;
  onClose: () => void;
}

/**
 * Full-screen React Native Modal host for `CustomCamera` so any screen or form
 * in the app uses this single custom camera UI without invoking the system camera.
 */
export default function CustomCameraModal({
  visible,
  initialFacing = "back",
  mode = "photo",
  onCapture,
  onBarcodeScanned,
  secondaryActionLabel,
  onSecondaryAction,
  onClose,
}: CustomCameraModalProps) {
  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      {visible ? (
        <CustomCamera
          initialFacing={initialFacing}
          mode={mode}
          onCapture={onCapture}
          onBarcodeScanned={onBarcodeScanned}
          secondaryActionLabel={secondaryActionLabel}
          onSecondaryAction={onSecondaryAction}
          onClose={onClose}
        />
      ) : null}
    </Modal>
  );
}

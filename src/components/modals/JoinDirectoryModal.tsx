import { Ionicons } from "@expo/vector-icons";
import React from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import MemberProfileForm from "@/components/forms/MemberProfileForm";
import { MCONNECT_COLORS } from "@/constants/mconnect";
import { useMConnect } from "@/context/MConnectContext";
import type { Member } from "@/types/mconnect";

interface JoinDirectoryModalProps {
  visible: boolean;
  onClose: () => void;
  editingMember: Member | null;
}

export default function JoinDirectoryModal({
  visible,
  onClose,
  editingMember,
}: JoinDirectoryModalProps) {
  const { authUser, ownProfile, authPromptMessage, setAuthPromptMessage } =
    useMConnect();
  const targetMember = editingMember ?? ownProfile;
  const isEditing = Boolean(targetMember?.id);

  const handleClose = () => {
    setAuthPromptMessage(null);
    onClose();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={handleClose}
    >
      <KeyboardAvoidingView
        style={styles.overlay}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <View style={styles.sheet}>
          <View style={styles.header}>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>
                {isEditing ? "Edit Sadasya Profile" : "+ Create Sadasya Profile"}
              </Text>
              <Text style={styles.subtitle}>
                {authUser?.email
                  ? `Account: ${authUser.email}`
                  : "Apni personal aur Samaj directory details save karein"}
              </Text>
            </View>
            <Pressable onPress={handleClose} hitSlop={8}>
              <Ionicons name="close" size={22} color={MCONNECT_COLORS.text} />
            </Pressable>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.body}
          >
            {authPromptMessage ? (
              <View style={styles.promptBox}>
                <Ionicons
                  name="information-circle"
                  size={16}
                  color={MCONNECT_COLORS.navy}
                />
                <Text style={styles.promptText}>{authPromptMessage}</Text>
              </View>
            ) : null}

            <MemberProfileForm
              targetMember={targetMember}
              onSuccess={handleClose}
              onCancel={handleClose}
            />
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.55)",
    justifyContent: "flex-end",
  },
  sheet: {
    backgroundColor: MCONNECT_COLORS.white,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    maxHeight: "90%",
  },
  header: {
    paddingHorizontal: 18,
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: "#F1F5F9",
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  title: { fontSize: 17, fontWeight: "800", color: MCONNECT_COLORS.text },
  subtitle: { fontSize: 12, color: MCONNECT_COLORS.textMuted, marginTop: 1 },
  body: { padding: 16, gap: 10, paddingBottom: 32 },
  promptBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#EFF6FF",
    borderWidth: 1,
    borderColor: "#BFDBFE",
    borderRadius: 10,
    padding: 10,
  },
  promptText: {
    flex: 1,
    fontSize: 12.5,
    color: MCONNECT_COLORS.navy,
    fontWeight: "600",
    lineHeight: 17,
  },
});

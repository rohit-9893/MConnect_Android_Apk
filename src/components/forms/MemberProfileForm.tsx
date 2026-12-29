import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";
import PhotoCaptureField from "@/components/common/PhotoCaptureField";
import LocationPickerModal from "@/components/location/LocationPickerModal";
import { MCONNECT_COLORS } from "@/constants/mconnect";
import { useMConnect } from "@/context/MConnectContext";
import type { Member, OwnerLocation } from "@/types/mconnect";
import { buildMemberProfilePayload } from "@/utils/cardPrivacy";
import { formatCoarseLocationLabel } from "@/utils/location";

interface MemberProfileFormProps {
  targetMember: Member | null;
  onSuccess: () => void;
  onCancel?: () => void;
  cancelLabel?: string;
}

function createInitialState(member: Member | null, fallbackMobile = "") {
  return {
    fullName: member?.name || "",
    gotra: member?.gotra || "",
    mobile: (member?.mobile || fallbackMobile).replace(/^\+91/, ""),
    kshetra: member?.kshetra || "",
    profilePhoto: member?.profilePhoto || "",
    homeAddress: member?.homeAddress || "",
    homeMapUrl: member?.homeMapUrl || "",
    showMobile: member?.visibility?.showMobile ?? false,
    showProfilePhoto: member?.visibility?.showProfilePhoto ?? true,
  };
}

/** Reusable Sadasya Profile form shared between /(auth)/complete-profile and JoinDirectoryModal. */
export default function MemberProfileForm({
  targetMember,
  onSuccess,
  onCancel,
  cancelLabel = "Cancel",
}: MemberProfileFormProps) {
  const { authUser, saveOwnProfile, resubmitOwnProfile } = useMConnect();
  const [form, setForm] = useState(() =>
    createInitialState(targetMember, authUser?.mobile || "")
  );
  const [locationValue, setLocationValue] = useState<OwnerLocation | null>(
    targetMember?.ownerLocation || null
  );
  const [locationModalOpen, setLocationModalOpen] = useState(false);
  const [capturedPhotoUri, setCapturedPhotoUri] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setForm(createInitialState(targetMember, authUser?.mobile || ""));
    setLocationValue(targetMember?.ownerLocation || null);
    setLocationModalOpen(false);
    setCapturedPhotoUri("");
    setError("");
  }, [targetMember, authUser?.mobile]);

  const isEditing = Boolean(targetMember?.id);

  const updateField = (key: keyof typeof form, value: string | boolean) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (error) setError("");
  };

  const generateHomeMapUrl = (addressText: string) => {
    const locHint =
      formatCoarseLocationLabel(locationValue, form.kshetra) || "India";
    const query = (addressText || locHint).trim();
    updateField(
      "homeMapUrl",
      `https://maps.google.com/?q=${encodeURIComponent(query)}`
    );
  };

  const handleSubmit = async () => {
    if (form.fullName.trim().length < 2 || form.gotra.trim().length < 2) {
      setError("Full Name aur Gotra (minimum 2 characters) dalna zaroori hai.");
      return;
    }

    const mobileDigits = form.mobile.replace(/\D/g, "").slice(-10);
    if (form.mobile.trim() && mobileDigits.length !== 10) {
      setError(
        "Valid 10-digit Indian mobile number enter karein ya khali chhodein."
      );
      return;
    }

    // New registrations require a confirmed structured location;
    // existing legacy profiles with Kshetra can be edited without forced migration.
    if (!locationValue && !(isEditing && form.kshetra)) {
      setError("Kripya apna location detect ya manually confirm karein.");
      return;
    }

    const payload = buildMemberProfilePayload({
      fullName: form.fullName,
      gotra: form.gotra,
      kshetra: !locationValue && isEditing && form.kshetra ? form.kshetra : undefined,
      location: locationValue,
      mobile: form.mobile,
      profilePhoto: form.profilePhoto,
      homeAddress: form.homeAddress,
      homeMapUrl: form.homeMapUrl,
      showMobile: form.showMobile,
      showProfilePhoto: form.showProfilePhoto,
      existingVisibility: targetMember?.visibility,
    });

    setIsSaving(true);
    setError("");
    try {
      await saveOwnProfile(payload);
      onSuccess();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Profile save nahi ho paaya."
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleResubmit = async () => {
    setIsSaving(true);
    setError("");
    try {
      await resubmitOwnProfile();
      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Resubmit fail ho gaya.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <View style={styles.container}>
      {targetMember?.approvalStatus === "rejected" ? (
        <View style={styles.rejectedBox}>
          <Text style={styles.rejectedTitle}>
            Profile Rejected
            {targetMember.rejectionReason
              ? `: ${targetMember.rejectionReason}`
              : ""}
          </Text>
          <Pressable
            onPress={handleResubmit}
            disabled={isSaving}
            style={styles.resubmitBtn}
          >
            <Text style={styles.resubmitText}>Resubmit for Review</Text>
          </Pressable>
        </View>
      ) : null}

      {error ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

      <Text style={styles.sectionHeading}>PERSONAL &amp; SAMAJ INFO</Text>

      {authUser?.email || targetMember?.email ? (
        <View style={styles.fieldWrap}>
          <Text style={styles.label}>Verified Email</Text>
          <View style={styles.readOnlyRow}>
            <Ionicons
              name="mail-outline"
              size={15}
              color={MCONNECT_COLORS.navy}
            />
            <Text numberOfLines={1} style={styles.readOnlyText}>
              {authUser?.email || targetMember?.email}
            </Text>
            <View style={styles.verifiedPill}>
              <Ionicons
                name="checkmark-circle"
                size={12}
                color={MCONNECT_COLORS.whatsapp}
              />
              <Text style={styles.verifiedPillText}>Verified</Text>
            </View>
          </View>
        </View>
      ) : null}

      <Field
        label="Full Name *"
        placeholder="e.g. Rajat Laddha"
        value={form.fullName}
        onChangeText={(v) => updateField("fullName", v)}
      />

      <Field
        label="Gotra *"
        placeholder="e.g. Laddha"
        value={form.gotra}
        onChangeText={(v) => updateField("gotra", v)}
      />

      <Field
        label="Mobile Number (10 Digits)"
        placeholder="e.g. 9826099881"
        keyboardType="phone-pad"
        maxLength={13}
        value={form.mobile}
        onChangeText={(v) => updateField("mobile", v)}
      />

      {isEditing ? (
        <View style={styles.fieldWrap}>
          <Text style={styles.label}>MConnect Member ID (Auto-Generated)</Text>
          <View style={styles.readOnlyRow}>
            <Ionicons
              name="id-card-outline"
              size={15}
              color={MCONNECT_COLORS.navy}
            />
            <Text style={styles.readOnlyText}>
              {targetMember?.memberCode || "Not assigned yet"}
            </Text>
          </View>
          {targetMember?.abmmId ? (
            <Text style={{ fontSize: 11, color: "#64748B", marginTop: 2 }}>
              Legacy Official ABMM ID: {targetMember.abmmId}
            </Text>
          ) : null}
        </View>
      ) : (
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 8,
            backgroundColor: "#EFF6FF",
            borderWidth: 1,
            borderColor: "#BFDBFE",
            borderRadius: 11,
            padding: 10,
          }}
        >
          <Ionicons name="sparkles-outline" size={16} color="#1D4ED8" />
          <Text style={{ flex: 1, fontSize: 11.5, color: "#1E3A8A", lineHeight: 16 }}>
            Aapka unique MConnect Member ID (MC-YYYY-XXXXXX) profile banne ke baad automatically generate hoga.
          </Text>
        </View>
      )}

      <PhotoCaptureField
        label="Profile Photo URL (Optional)"
        placeholder="https://example.com/photo.jpg"
        remoteUrl={form.profilePhoto}
        capturedUri={capturedPhotoUri}
        initialFacing="front"
        onChangeRemoteUrl={(v) => updateField("profilePhoto", v)}
        onChangeCapturedUri={setCapturedPhotoUri}
      />

      <View style={styles.chipSection}>
        <Text style={styles.label}>
          {isEditing && !locationValue && form.kshetra
            ? "Location (Optional upgrade from legacy Kshetra)"
            : "Your Location *"}
        </Text>
        <Pressable
          onPress={() => setLocationModalOpen(true)}
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 10,
            borderWidth: 1,
            borderColor: locationValue
              ? MCONNECT_COLORS.gold
              : MCONNECT_COLORS.border,
            backgroundColor: locationValue ? "#FEFCE8" : "#F8FAFC",
            borderRadius: 12,
            padding: 12,
          }}
        >
          <Ionicons
            name={locationValue ? "location" : "locate-outline"}
            size={18}
            color={locationValue ? MCONNECT_COLORS.goldDark : MCONNECT_COLORS.navy}
          />
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 13.5, fontWeight: "700", color: MCONNECT_COLORS.navy }}>
              {locationValue
                ? formatCoarseLocationLabel(locationValue)
                : isEditing && form.kshetra
                ? `Legacy Kshetra: ${form.kshetra}`
                : "Select or detect your location"}
            </Text>
            <Text style={{ fontSize: 11, color: "#64748B", marginTop: 1 }}>
              {locationValue
                ? `${locationValue.source === "gps" ? "GPS detected" : "Manual"} · Tap to change (pin stays private)`
                : "Tap karein — GPS auto-detect ya manual entry"}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color="#64748B" />
        </Pressable>
      </View>

      <LocationPickerModal
        visible={locationModalOpen}
        title="Confirm Your Location"
        initialLocation={locationValue}
        onClose={() => setLocationModalOpen(false)}
        onConfirm={(loc) => {
          setLocationValue(loc);
          if (error) setError("");
        }}
      />

      <Field
        label="Home Address (Optional & Private — Share/Public mein nahi dikhega)"
        placeholder="e.g. 42, Usha Nagar Extension, Indore"
        value={form.homeAddress}
        onChangeText={(v) => updateField("homeAddress", v)}
      />

      <View style={styles.mapInputWrap}>
        <Field
          label="Home Google Maps Link (Optional & Private)"
          placeholder="https://maps.google.com/?q=..."
          autoCapitalize="none"
          value={form.homeMapUrl}
          onChangeText={(v) => updateField("homeMapUrl", v)}
        />
        <Pressable
          onPress={() => generateHomeMapUrl(form.homeAddress)}
          style={styles.mapGenBtn}
        >
          <Ionicons
            name="location-outline"
            size={13}
            color={MCONNECT_COLORS.goldDark}
          />
          <Text style={styles.mapGenText}>Auto Generate Map Link</Text>
        </Pressable>
      </View>

      <Text style={styles.sectionHeading}>PRIVACY SETTINGS</Text>
      <View style={styles.switchRow}>
        <Text style={styles.switchLabel}>Show Profile Photo publicly</Text>
        <Switch
          value={form.showProfilePhoto}
          onValueChange={(v) => updateField("showProfilePhoto", v)}
        />
      </View>
      <View style={styles.switchRow}>
        <Text style={styles.switchLabel}>
          Allow Public Mobile Display (once verified)
        </Text>
        <Switch
          value={form.showMobile}
          onValueChange={(v) => updateField("showMobile", v)}
        />
      </View>

      <Text style={styles.approvalNote}>
        Note: Profile save hone ke baad Admin approval ke baad public directory
        mein live dikhega. Shop ya Business details aap baad mein alag Register
        Business flow se add kar sakte hain.
      </Text>

      <View style={styles.footerBtns}>
        {onCancel ? (
          <Pressable onPress={onCancel} style={styles.cancelBtn}>
            <Text style={styles.cancelText}>{cancelLabel}</Text>
          </Pressable>
        ) : null}
        <Pressable
          onPress={handleSubmit}
          disabled={isSaving}
          style={styles.submitBtn}
        >
          {isSaving ? (
            <ActivityIndicator size="small" color={MCONNECT_COLORS.white} />
          ) : (
            <Text style={styles.submitText}>
              {isEditing ? "Save Changes" : "Save Sadasya Profile"}
            </Text>
          )}
        </Pressable>
      </View>
    </View>
  );
}

function Field({
  label,
  ...props
}: { label: string } & React.ComponentProps<typeof TextInput>) {
  return (
    <View style={styles.fieldWrap}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        placeholderTextColor="#94A3B8"
        style={styles.input}
        {...props}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 10 },
  rejectedBox: {
    backgroundColor: MCONNECT_COLORS.dangerBg,
    borderWidth: 1,
    borderColor: MCONNECT_COLORS.dangerBorder,
    borderRadius: 10,
    padding: 10,
    gap: 8,
  },
  rejectedTitle: {
    fontSize: 12,
    fontWeight: "700",
    color: MCONNECT_COLORS.danger,
  },
  resubmitBtn: {
    backgroundColor: MCONNECT_COLORS.navy,
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: "center",
  },
  resubmitText: {
    fontSize: 12,
    fontWeight: "800",
    color: MCONNECT_COLORS.white,
  },
  errorBox: {
    backgroundColor: MCONNECT_COLORS.dangerBg,
    borderWidth: 1,
    borderColor: MCONNECT_COLORS.dangerBorder,
    borderRadius: 10,
    padding: 10,
  },
  errorText: { fontSize: 12, color: MCONNECT_COLORS.danger, fontWeight: "600" },
  sectionHeading: {
    fontSize: 11,
    fontWeight: "800",
    color: MCONNECT_COLORS.goldDark,
    letterSpacing: 0.6,
    marginTop: 6,
  },
  fieldWrap: { gap: 4 },
  label: {
    fontSize: 12,
    fontWeight: "700",
    color: MCONNECT_COLORS.textSecondary,
  },
  input: {
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: MCONNECT_COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13.5,
    color: MCONNECT_COLORS.text,
  },
  readOnlyRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#F1F5F9",
    borderWidth: 1,
    borderColor: MCONNECT_COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  readOnlyText: {
    flex: 1,
    fontSize: 13,
    fontWeight: "600",
    color: MCONNECT_COLORS.text,
  },
  verifiedPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: MCONNECT_COLORS.whatsappBg,
    borderWidth: 1,
    borderColor: MCONNECT_COLORS.whatsappBorder,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  verifiedPillText: {
    fontSize: 10.5,
    fontWeight: "700",
    color: MCONNECT_COLORS.whatsapp,
  },
  mapInputWrap: { gap: 6 },
  mapGenBtn: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingVertical: 4,
  },
  mapGenText: {
    fontSize: 12,
    fontWeight: "700",
    color: MCONNECT_COLORS.goldDark,
  },
  chipSection: { gap: 6 },
  chipRow: { gap: 6 },
  chip: {
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  chipActive: {
    backgroundColor: MCONNECT_COLORS.navy,
    borderColor: MCONNECT_COLORS.navy,
  },
  chipIdle: {
    backgroundColor: "#F8FAFC",
    borderColor: MCONNECT_COLORS.border,
  },
  chipText: { fontSize: 12, fontWeight: "600" },
  chipTextActive: { color: MCONNECT_COLORS.white },
  chipTextIdle: { color: MCONNECT_COLORS.textSecondary },
  switchRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#F8FAFC",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: MCONNECT_COLORS.border,
  },
  switchLabel: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: "600",
    color: MCONNECT_COLORS.text,
  },
  approvalNote: {
    fontSize: 11.5,
    color: MCONNECT_COLORS.textMuted,
    lineHeight: 16,
  },
  footerBtns: { flexDirection: "row", gap: 10, marginTop: 10 },
  cancelBtn: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: MCONNECT_COLORS.border,
    alignItems: "center",
  },
  cancelText: { fontSize: 13.5, fontWeight: "700", color: "#475569" },
  submitBtn: {
    flex: 2,
    paddingVertical: 13,
    borderRadius: 12,
    backgroundColor: MCONNECT_COLORS.navy,
    alignItems: "center",
  },
  submitText: {
    fontSize: 13.5,
    fontWeight: "800",
    color: MCONNECT_COLORS.white,
  },
});

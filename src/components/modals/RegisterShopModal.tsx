import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";
import QRCode from "react-native-qrcode-svg";
import PhotoCaptureField from "@/components/common/PhotoCaptureField";
import BusinessHoursEditor from "@/components/business/BusinessHoursEditor";
import CommunityOfferEditor, {
  type CommunityOfferDraftState,
} from "@/components/business/CommunityOfferEditor";
import LocationPickerModal from "@/components/location/LocationPickerModal";
import {
  BUSINESS_CATEGORIES,
  MCONNECT_COLORS,
} from "@/constants/mconnect";
import { useMConnect } from "@/context/MConnectContext";
import type {
  BusinessHours,
  BusinessPayload,
  BusinessQrStatus,
  OwnerLocation,
  Shop,
} from "@/types/mconnect";
import {
  buildBusinessUpdateDiff,
  createDefaultCommunityOffer,
  validateBusinessHours,
  validateCommunityOffer,
} from "@/utils/businessPhase3";
import { formatCoarseLocationLabel } from "@/utils/location";
import { shareQrSvgAsPng } from "@/utils/qrShare";

const CATEGORY_OPTIONS = BUSINESS_CATEGORIES.filter(
  (c) => c !== "All Categories"
);

interface RegisterShopModalProps {
  visible: boolean;
  onClose: () => void;
  editingShop: Shop | null;
}

function createInitialShopState(shop: Shop | null) {
  return {
    name: shop?.name || "",
    designation: shop?.designation || "",
    category: shop?.category || CATEGORY_OPTIONS[0],
    // Never copy member's personal kshetra or personal location into a new business!
    kshetra: shop?.kshetra || "",
    description: shop?.description || "",
    businessPhone: (shop?.mobile || "").replace(/^\+91/, ""),
    whatsappNumber: (shop?.whatsappNumber || "").replace(/^\+91/, ""),
    address: shop?.address || "",
    mapUrl: shop?.mapUrl || "",
    website: shop?.website || "",
    logoUrl: shop?.logoUrl || "",
    productsText: Array.isArray(shop?.products) ? shop.products.join(", ") : "",
    // Opt-in privacy defaults for new businesses (preserve saved values when editing)
    showBusinessPhone: shop ? Boolean(shop.visibility?.showBusinessPhone) : false,
    showWhatsappNumber: shop ? Boolean(shop.visibility?.showWhatsappNumber) : false,
    showAddress: shop?.visibility?.showAddress ?? true,
  };
}

function createInitialOfferDraft(shop: Shop | null): CommunityOfferDraftState {
  const offer = shop?.communityOffer || createDefaultCommunityOffer();
  return {
    enabled: Boolean(offer.enabled),
    title: offer.title || "",
    description: offer.description || "",
    discountPercentText:
      typeof offer.discountPercent === "number"
        ? String(offer.discountPercent)
        : "",
    couponCode: offer.couponCode || "",
  };
}

function toOriginalBusinessPayload(shop: Shop): BusinessPayload {
  const phoneDigits = (shop.mobile || "").replace(/\D/g, "").slice(-10);
  const waDigits = (shop.whatsappNumber || "").replace(/\D/g, "").slice(-10);
  return {
    name: (shop.name || "").trim(),
    designation: (shop.designation || "").trim(),
    category: shop.category,
    ...(shop.kshetra ? { kshetra: shop.kshetra } : {}),
    ...(shop.ownerLocation ? { location: shop.ownerLocation } : {}),
    description: (shop.description || "").trim(),
    address: (shop.address || "").trim(),
    mapUrl: (shop.mapUrl || "").trim(),
    website: (shop.website || "").trim(),
    logoUrl: (shop.logoUrl || "").trim(),
    products: Array.isArray(shop.products) ? shop.products : [],
    businessPhone: phoneDigits.length === 10 ? phoneDigits : null,
    whatsappNumber: waDigits.length === 10 ? waDigits : null,
    visibility: {
      showBusinessPhone: Boolean(shop.visibility?.showBusinessPhone),
      showWhatsappNumber: Boolean(shop.visibility?.showWhatsappNumber),
      showAddress: shop.visibility?.showAddress ?? true,
    },
    ...(shop.businessHours ? { businessHours: shop.businessHours } : {}),
    communityOffer: shop.communityOffer || createDefaultCommunityOffer(),
  };
}

export default function RegisterShopModal({
  visible,
  onClose,
  editingShop,
}: RegisterShopModalProps) {
  const {
    createBusiness,
    updateBusiness,
    resubmitBusiness,
    generateBusinessQr,
  } = useMConnect();

  const [form, setForm] = useState(() => createInitialShopState(editingShop));
  const [businessLocation, setBusinessLocation] = useState<OwnerLocation | null>(
    editingShop?.ownerLocation || null
  );
  const [locationModalOpen, setLocationModalOpen] = useState(false);
  const [hoursState, setHoursState] = useState<BusinessHours | null>(
    editingShop?.businessHours ?? null
  );
  const [offerDraft, setOfferDraft] = useState<CommunityOfferDraftState>(() =>
    createInitialOfferDraft(editingShop)
  );
  const [savedBusiness, setSavedBusiness] = useState<Shop | null>(null);
  const [qrState, setQrState] = useState<BusinessQrStatus | null>(null);
  const [capturedLogoUri, setCapturedLogoUri] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [isGeneratingQr, setIsGeneratingQr] = useState(false);
  const [error, setError] = useState("");
  const qrRef = useRef<{
    toDataURL?: (cb: (data: string) => void) => void;
  } | null>(null);

  useEffect(() => {
    if (visible) {
      setForm(createInitialShopState(editingShop));
      setBusinessLocation(editingShop?.ownerLocation || null);
      setLocationModalOpen(false);
      setHoursState(editingShop?.businessHours ?? null);
      setOfferDraft(createInitialOfferDraft(editingShop));
      setSavedBusiness(null);
      setQrState(null);
      setCapturedLogoUri("");
      setError("");
    }
  }, [visible, editingShop]);

  const isEditing = Boolean(editingShop?.id);

  // Live preview of whether current edits trigger approval reset on an approved business
  const willResetApproval = (() => {
    if (!isEditing || !editingShop || editingShop.approvalStatus !== "approved") {
      return false;
    }
    const products = form.productsText
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const previewNext: BusinessPayload = {
      name: form.name.trim(),
      designation: form.designation.trim(),
      category: form.category,
      ...(form.kshetra ? { kshetra: form.kshetra } : {}),
      ...(businessLocation ? { location: businessLocation } : {}),
      description: form.description.trim(),
      address: form.address.trim(),
      mapUrl: form.mapUrl.trim(),
      website: form.website.trim(),
      logoUrl: form.logoUrl.trim(),
      products,
    };
    return buildBusinessUpdateDiff(toOriginalBusinessPayload(editingShop), previewNext)
      .majorChanged;
  })();

  const updateField = (
    key: keyof typeof form,
    value: string | boolean
  ) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (error) setError("");
  };

  const handleGenerateMap = () => {
    const locHint =
      formatCoarseLocationLabel(businessLocation, form.kshetra) || "India";
    const query = [form.name, form.address || locHint].filter(Boolean).join(", ");
    updateField(
      "mapUrl",
      `https://maps.google.com/?q=${encodeURIComponent(query)}`
    );
  };

  const handleSubmit = async () => {
    if (form.name.trim().length < 2) {
      setError("Shop / Business Name kam se kam 2 characters ka hona chahiye.");
      return;
    }

    if (!businessLocation && !(isEditing && form.kshetra)) {
      setError(
        "Kripya business ka apna independent location detect ya manually confirm karein."
      );
      return;
    }

    const phoneDigits = form.businessPhone.replace(/\D/g, "").slice(-10);
    if (form.businessPhone.trim() && phoneDigits.length !== 10) {
      setError("Valid 10-digit Business Phone number enter karein.");
      return;
    }

    const waDigits = form.whatsappNumber.replace(/\D/g, "").slice(-10);
    if (form.whatsappNumber.trim() && waDigits.length !== 10) {
      setError("Valid 10-digit WhatsApp number enter karein.");
      return;
    }

    const products = form.productsText
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    const hoursError = validateBusinessHours(hoursState);
    if (hoursError) {
      setError(hoursError);
      return;
    }

    const offerValidation = validateCommunityOffer(offerDraft);
    if (offerValidation.error || !offerValidation.parsed) {
      setError(offerValidation.error || "Invalid community offer details.");
      return;
    }

    const hasOfferInput =
      offerValidation.parsed.enabled ||
      offerValidation.parsed.title.length > 0 ||
      offerValidation.parsed.description.length > 0 ||
      offerValidation.parsed.discountPercent !== null ||
      offerValidation.parsed.couponCode.length > 0 ||
      Boolean(editingShop?.communityOffer);

    const payload: BusinessPayload = {
      name: form.name.trim(),
      designation: form.designation.trim(),
      category: form.category,
      ...(!businessLocation && isEditing && form.kshetra
        ? { kshetra: form.kshetra }
        : {}),
      ...(businessLocation ? { location: businessLocation } : {}),
      description: form.description.trim(),
      address: form.address.trim(),
      mapUrl: form.mapUrl.trim(),
      website: form.website.trim(),
      logoUrl: form.logoUrl.trim(),
      products,
      businessPhone: phoneDigits.length === 10 ? phoneDigits : null,
      whatsappNumber: waDigits.length === 10 ? waDigits : null,
      visibility: {
        showBusinessPhone: Boolean(form.showBusinessPhone),
        showWhatsappNumber: Boolean(form.showWhatsappNumber),
        showAddress: Boolean(form.showAddress),
      },
      ...(hoursState ? { businessHours: hoursState } : {}),
      ...(hasOfferInput ? { communityOffer: offerValidation.parsed } : {}),
    };

    setIsSaving(true);
    setError("");
    try {
      if (isEditing && editingShop) {
        const { patch } = buildBusinessUpdateDiff(
          toOriginalBusinessPayload(editingShop),
          payload
        );
        if (Object.keys(patch).length === 0) {
          onClose();
          return;
        }
        await updateBusiness(editingShop.id, patch);
        onClose();
        return;
      }

      const created = await createBusiness(payload);
      setSavedBusiness(created);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Business save nahi ho paaya."
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleExplicitGenerateQr = async () => {
    if (!savedBusiness?.id) return;
    setIsGeneratingQr(true);
    setError("");
    try {
      const qr = await generateBusinessQr(savedBusiness.id);
      setQrState(qr);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Counter QR generate nahi ho paaya."
      );
    } finally {
      setIsGeneratingQr(false);
    }
  };

  const handleResubmit = async () => {
    if (!editingShop?.id) return;
    setIsSaving(true);
    setError("");
    try {
      await resubmitBusiness(editingShop.id);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Business resubmit fail hua."
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        style={styles.overlay}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <View style={styles.sheet}>
          <View style={styles.header}>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>
                {savedBusiness
                  ? "Business Submitted!"
                  : isEditing
                  ? "Edit Shop Details"
                  : "+ Register Business (Vyapar)"}
              </Text>
              <Text style={styles.subtitle}>
                {savedBusiness
                  ? "Admin review ke baad public Vyapar directory mein live hoga"
                  : "Apni shop register karein aur Counter QR generate karein"}
              </Text>
            </View>
            <Pressable onPress={onClose} hitSlop={8}>
              <Ionicons name="close" size={22} color={MCONNECT_COLORS.text} />
            </Pressable>
          </View>

          {savedBusiness ? (
            <View style={styles.successWrap}>
              <View style={styles.successPill}>
                <Ionicons
                  name="checkmark-circle"
                  size={16}
                  color={MCONNECT_COLORS.whatsapp}
                />
                <Text style={styles.successPillText}>
                  {savedBusiness.name} saved (
                  {(savedBusiness.approvalStatus || "pending").toUpperCase()})
                </Text>
              </View>

              {error ? (
                <View style={styles.errorBox}>
                  <Text style={styles.errorText}>{error}</Text>
                </View>
              ) : null}

              {qrState?.hasQr && qrState.qrPayload ? (
                <View style={styles.qrCard}>
                  <QRCode
                    value={qrState.qrPayload}
                    size={185}
                    ecl="M"
                    quietZone={8}
                    getRef={(ref) => {
                      qrRef.current = ref;
                    }}
                  />
                  <Text style={styles.qrShopName}>{savedBusiness.name}</Text>
                  <Text style={styles.qrStatusNote}>
                    {qrState.isScannable
                      ? "QR Active & Scannable"
                      : "Business approve hote hi yeh QR automatically scannable ho jayega."}
                  </Text>
                </View>
              ) : (
                <View style={styles.qrPromptBox}>
                  <Ionicons
                    name="qr-code-outline"
                    size={34}
                    color={MCONNECT_COLORS.navy}
                  />
                  <Text style={styles.qrPromptTitle}>
                    Shop Counter QR Ready Karein
                  </Text>
                  <Text style={styles.qrPromptSub}>
                    Explicit tap par backend se secure 32-char QR link generate
                    hoga.
                  </Text>
                  <Pressable
                    onPress={handleExplicitGenerateQr}
                    disabled={isGeneratingQr}
                    style={styles.goldActionBtnFull}
                  >
                    {isGeneratingQr ? (
                      <ActivityIndicator
                        size="small"
                        color={MCONNECT_COLORS.navy}
                      />
                    ) : (
                      <>
                        <Ionicons
                          name="qr-code"
                          size={15}
                          color={MCONNECT_COLORS.navy}
                        />
                        <Text style={styles.goldActionText}>
                          Generate Counter QR
                        </Text>
                      </>
                    )}
                  </Pressable>
                </View>
              )}

              <View style={styles.footerBtns}>
                {qrState?.hasQr ? (
                  <Pressable
                    onPress={() =>
                      shareQrSvgAsPng(
                        qrRef.current,
                        `${savedBusiness.name}-counter-qr`,
                        `Share ${savedBusiness.name} Counter QR`
                      )
                    }
                    style={styles.goldActionBtn}
                  >
                    <Ionicons
                      name="download-outline"
                      size={16}
                      color={MCONNECT_COLORS.navy}
                    />
                    <Text style={styles.goldActionText}>Share / Save QR</Text>
                  </Pressable>
                ) : null}
                <Pressable onPress={onClose} style={styles.doneBtn}>
                  <Text style={styles.doneText}>Done</Text>
                </Pressable>
              </View>
            </View>
          ) : (
            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.body}
            >
              {editingShop?.approvalStatus === "rejected" ? (
                <View style={styles.rejectedBox}>
                  <Text style={styles.rejectedText}>
                    Rejected
                    {editingShop.rejectionReason
                      ? `: ${editingShop.rejectionReason}`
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

              <Field
                label="Shop / Business Name *"
                placeholder="e.g. Laddha Textiles & Trading Co."
                value={form.name}
                onChangeText={(v) => updateField("name", v)}
              />

              <Field
                label="Designation / Tagline"
                placeholder="e.g. Founder & Wholesale Dealer"
                value={form.designation}
                onChangeText={(v) => updateField("designation", v)}
              />

              <View style={styles.chipSection}>
                <Text style={styles.label}>Category *</Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.chipRow}
                >
                  {CATEGORY_OPTIONS.map((c) => {
                    const active = form.category === c;
                    return (
                      <Pressable
                        key={c}
                        onPress={() => updateField("category", c)}
                        style={[
                          styles.chip,
                          active ? styles.chipActive : styles.chipIdle,
                        ]}
                      >
                        <Text
                          style={[
                            styles.chipText,
                            active ? styles.chipTextActive : styles.chipTextIdle,
                          ]}
                        >
                          {c}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </View>

              <View style={styles.chipSection}>
                <Text style={styles.label}>
                  {isEditing && !businessLocation && form.kshetra
                    ? "Business Location (Optional upgrade from legacy Kshetra)"
                    : "Business Location * (Independent from personal location)"}
                </Text>
                <Pressable
                  onPress={() => setLocationModalOpen(true)}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 10,
                    borderWidth: 1,
                    borderColor: businessLocation
                      ? MCONNECT_COLORS.gold
                      : MCONNECT_COLORS.border,
                    backgroundColor: businessLocation ? "#FEFCE8" : "#F8FAFC",
                    borderRadius: 12,
                    padding: 12,
                  }}
                >
                  <Ionicons
                    name={businessLocation ? "storefront" : "locate-outline"}
                    size={18}
                    color={
                      businessLocation
                        ? MCONNECT_COLORS.goldDark
                        : MCONNECT_COLORS.navy
                    }
                  />
                  <View style={{ flex: 1 }}>
                    <Text
                      style={{
                        fontSize: 13.5,
                        fontWeight: "700",
                        color: MCONNECT_COLORS.navy,
                      }}
                    >
                      {businessLocation
                        ? formatCoarseLocationLabel(businessLocation)
                        : isEditing && form.kshetra
                        ? `Legacy Kshetra: ${form.kshetra}`
                        : "Select or detect business location"}
                    </Text>
                    <Text style={{ fontSize: 11, color: "#64748B", marginTop: 1 }}>
                      {businessLocation
                        ? `${businessLocation.source === "gps" ? "GPS detected" : "Manual"} · Tap to edit (pin stays private)`
                        : "Shop ka apna area, city aur state confirm karein"}
                    </Text>
                  </View>
                  <Ionicons name="chevron-forward" size={18} color="#64748B" />
                </Pressable>
              </View>

              {willResetApproval ? (
                <View
                  style={{
                    backgroundColor: "#FFFBEB",
                    borderWidth: 1,
                    borderColor: "#FCD34D",
                    borderRadius: 11,
                    padding: 10,
                    flexDirection: "row",
                    gap: 8,
                    alignItems: "flex-start",
                  }}
                >
                  <Ionicons name="warning-outline" size={16} color="#B45309" />
                  <Text
                    style={{
                      flex: 1,
                      fontSize: 11.5,
                      color: "#92400E",
                      lineHeight: 16,
                    }}
                  >
                    Major field (name, category, address, mapUrl, website, products, ya coarse location area/city/state/country) badalne par approved business wapas{" "}
                    <Text style={{ fontWeight: "800" }}>pending</Text> review mein jayega. Sirf GPS coordinate/postal correction minor edit hai.
                  </Text>
                </View>
              ) : null}

              <LocationPickerModal
                visible={locationModalOpen}
                title="Confirm Business Location"
                subtitle="Yeh location sirf is business ke liye save hogi — aapke personal location se alag."
                initialLocation={businessLocation}
                onClose={() => setLocationModalOpen(false)}
                onConfirm={(loc) => {
                  setBusinessLocation(loc);
                  if (error) setError("");
                }}
              />

              <Field
                label="About / Description"
                placeholder="Wholesale Chanderi & Maheshwari sarees..."
                multiline
                value={form.description}
                onChangeText={(v) => updateField("description", v)}
              />

              <Field
                label="Business Phone (10 Digits)"
                placeholder="e.g. 9826099881"
                keyboardType="phone-pad"
                maxLength={13}
                value={form.businessPhone}
                onChangeText={(v) => updateField("businessPhone", v)}
              />

              <Field
                label="WhatsApp Number (10 Digits)"
                placeholder="e.g. 9826099881"
                keyboardType="phone-pad"
                maxLength={13}
                value={form.whatsappNumber}
                onChangeText={(v) => updateField("whatsappNumber", v)}
              />

              <PhotoCaptureField
                label="Shop Photo / Logo URL (Optional)"
                placeholder="https://example.com/shop-logo.jpg"
                remoteUrl={form.logoUrl}
                capturedUri={capturedLogoUri}
                initialFacing="back"
                onChangeRemoteUrl={(v) => updateField("logoUrl", v)}
                onChangeCapturedUri={setCapturedLogoUri}
              />

              <Field
                label="Shop Address"
                placeholder="e.g. Shop 24, M.T. Cloth Market, Indore"
                value={form.address}
                onChangeText={(v) => updateField("address", v)}
              />

              <Field
                label="Google Maps Link"
                placeholder="https://maps.google.com/?q=..."
                autoCapitalize="none"
                value={form.mapUrl}
                onChangeText={(v) => updateField("mapUrl", v)}
              />
              <Pressable onPress={handleGenerateMap} style={styles.mapGenBtn}>
                <Ionicons
                  name="location-outline"
                  size={14}
                  color={MCONNECT_COLORS.goldDark}
                />
                <Text style={styles.mapGenText}>Generate Map Link</Text>
              </Pressable>

              <Field
                label="Website URL"
                placeholder="https://example.com"
                autoCapitalize="none"
                value={form.website}
                onChangeText={(v) => updateField("website", v)}
              />

              <Field
                label="Products / Services (comma separated)"
                placeholder="e.g. Silk Sarees, Handloom, Wedding Suits"
                value={form.productsText}
                onChangeText={(v) => updateField("productsText", v)}
              />

              <BusinessHoursEditor
                value={hoursState}
                onChange={(next) => {
                  setHoursState(next);
                  if (error) setError("");
                }}
                hasExistingServerHours={Boolean(editingShop?.businessHours)}
              />

              <CommunityOfferEditor
                value={offerDraft}
                onChange={(next) => {
                  setOfferDraft(next);
                  if (error) setError("");
                }}
              />

              <Text style={styles.sectionHeading}>PUBLIC VISIBILITY</Text>
              <View style={styles.switchRow}>
                <Text style={styles.switchLabel}>Show Address &amp; Map publicly</Text>
                <Switch
                  value={form.showAddress}
                  onValueChange={(v) => updateField("showAddress", v)}
                />
              </View>
              <View style={styles.switchRow}>
                <Text style={styles.switchLabel}>Show Business Phone</Text>
                <Switch
                  value={form.showBusinessPhone}
                  onValueChange={(v) => updateField("showBusinessPhone", v)}
                />
              </View>
              <View style={styles.switchRow}>
                <Text style={styles.switchLabel}>Show WhatsApp Number</Text>
                <Switch
                  value={form.showWhatsappNumber}
                  onValueChange={(v) => updateField("showWhatsappNumber", v)}
                />
              </View>

              {isEditing && editingShop?.approvalStatus === "approved" ? (
                <Text style={{ fontSize: 11, color: "#475569", lineHeight: 15 }}>
                  Note: Business hours, offers, description, aur visibility updates
                  minor edits hain — approval aur QR code active rahenge.
                </Text>
              ) : null}

              <View style={styles.footerBtns}>
                <Pressable onPress={onClose} style={styles.cancelBtn}>
                  <Text style={styles.cancelText}>Cancel</Text>
                </Pressable>
                <Pressable
                  onPress={handleSubmit}
                  disabled={isSaving}
                  style={styles.submitBtn}
                >
                  {isSaving ? (
                    <ActivityIndicator
                      size="small"
                      color={MCONNECT_COLORS.navy}
                    />
                  ) : (
                    <>
                      <Ionicons
                        name="storefront"
                        size={15}
                        color={MCONNECT_COLORS.navy}
                      />
                      <Text style={styles.submitText}>
                        {isEditing ? "Save Updates" : "Register Business"}
                      </Text>
                    </>
                  )}
                </Pressable>
              </View>
            </ScrollView>
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function Field({
  label,
  ...inputProps
}: { label: string } & React.ComponentProps<typeof TextInput>) {
  return (
    <View style={styles.fieldGroup}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        placeholderTextColor="#94A3B8"
        style={styles.input}
        {...inputProps}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(2, 6, 23, 0.6)",
    justifyContent: "flex-end",
  },
  sheet: {
    backgroundColor: MCONNECT_COLORS.white,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: "90%",
    paddingTop: 18,
    paddingHorizontal: 18,
    paddingBottom: 20,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    borderBottomWidth: 1,
    borderBottomColor: "#F1F5F9",
    paddingBottom: 12,
    gap: 12,
  },
  title: { fontSize: 17, fontWeight: "800", color: MCONNECT_COLORS.text },
  subtitle: { fontSize: 12, color: MCONNECT_COLORS.textMuted, marginTop: 2 },
  body: { paddingTop: 14, gap: 11, paddingBottom: 24 },
  rejectedBox: {
    backgroundColor: MCONNECT_COLORS.dangerBg,
    borderWidth: 1,
    borderColor: MCONNECT_COLORS.dangerBorder,
    borderRadius: 10,
    padding: 10,
    gap: 8,
  },
  rejectedText: {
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
    padding: 10,
    borderRadius: 10,
    width: "100%",
  },
  errorText: { fontSize: 12, fontWeight: "700", color: MCONNECT_COLORS.danger },
  fieldGroup: { gap: 5 },
  label: { fontSize: 12.5, fontWeight: "700", color: "#334155" },
  input: {
    borderWidth: 1,
    borderColor: "#CBD5E1",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: MCONNECT_COLORS.text,
    backgroundColor: MCONNECT_COLORS.white,
  },
  chipSection: { gap: 6 },
  chipRow: { gap: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 10 },
  chipActive: { backgroundColor: MCONNECT_COLORS.navy },
  chipIdle: { backgroundColor: "#F1F5F9" },
  chipText: { fontSize: 12, fontWeight: "700" },
  chipTextActive: { color: MCONNECT_COLORS.gold },
  chipTextIdle: { color: "#334155" },
  mapGenBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: MCONNECT_COLORS.border,
    paddingVertical: 9,
    borderRadius: 10,
  },
  mapGenText: { fontSize: 12, fontWeight: "700", color: "#334155" },
  sectionHeading: {
    fontSize: 11,
    fontWeight: "800",
    color: MCONNECT_COLORS.goldDark,
    letterSpacing: 0.6,
    marginTop: 4,
  },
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
  footerBtns: { flexDirection: "row", gap: 10, marginTop: 10, width: "100%" },
  cancelBtn: {
    flex: 1,
    backgroundColor: "#F1F5F9",
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: "center",
  },
  cancelText: { fontSize: 13.5, fontWeight: "700", color: "#334155" },
  submitBtn: {
    flex: 2,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: MCONNECT_COLORS.gold,
    paddingVertical: 12,
    borderRadius: 12,
  },
  submitText: {
    fontSize: 13.5,
    fontWeight: "800",
    color: MCONNECT_COLORS.navy,
  },
  successWrap: {
    paddingTop: 16,
    alignItems: "center",
    gap: 14,
  },
  successPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: MCONNECT_COLORS.whatsappBg,
    borderWidth: 1,
    borderColor: MCONNECT_COLORS.whatsappBorder,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
  },
  successPillText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#065F46",
  },
  qrPromptBox: {
    width: "100%",
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: MCONNECT_COLORS.border,
    borderRadius: 16,
    padding: 18,
    alignItems: "center",
    gap: 8,
  },
  qrPromptTitle: {
    fontSize: 14,
    fontWeight: "800",
    color: MCONNECT_COLORS.text,
  },
  qrPromptSub: {
    fontSize: 12,
    color: MCONNECT_COLORS.textMuted,
    textAlign: "center",
  },
  goldActionBtnFull: {
    width: "100%",
    marginTop: 6,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: MCONNECT_COLORS.gold,
    paddingVertical: 12,
    borderRadius: 12,
  },
  qrCard: {
    backgroundColor: MCONNECT_COLORS.white,
    borderWidth: 2,
    borderColor: "#FCD34D",
    borderRadius: 18,
    padding: 18,
    alignItems: "center",
    width: "100%",
  },
  qrShopName: {
    marginTop: 12,
    fontSize: 14,
    fontWeight: "800",
    color: MCONNECT_COLORS.text,
  },
  qrStatusNote: {
    marginTop: 4,
    fontSize: 11.5,
    color: MCONNECT_COLORS.textMuted,
    textAlign: "center",
  },
  goldActionBtn: {
    flex: 1.4,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: MCONNECT_COLORS.gold,
    paddingVertical: 12,
    borderRadius: 12,
  },
  goldActionText: {
    fontSize: 13,
    fontWeight: "800",
    color: MCONNECT_COLORS.navy,
  },
  doneBtn: {
    flex: 1,
    backgroundColor: MCONNECT_COLORS.navy,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: "center",
  },
  doneText: {
    fontSize: 13,
    fontWeight: "800",
    color: MCONNECT_COLORS.white,
  },
});

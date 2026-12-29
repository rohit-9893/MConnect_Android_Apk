import { Ionicons } from "@expo/vector-icons";
import React, { useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from "react-native";
import { MCONNECT_COLORS } from "@/constants/mconnect";
import type { BusinessDayKey, BusinessHours } from "@/types/mconnect";
import {
  BUSINESS_DAYS,
  BUSINESS_HOURS_TIMEZONE,
  DAY_LABELS,
  TIME_PICKER_OPTIONS,
  createClosedDay,
  createDefaultBusinessHours,
  formatDayHoursLabel,
  formatTime12Hour,
  isOvernightWindow,
} from "@/utils/businessPhase3";

interface BusinessHoursEditorProps {
  value: BusinessHours | null;
  onChange: (next: BusinessHours | null) => void;
  hasExistingServerHours?: boolean;
}

interface PickerTarget {
  day: BusinessDayKey;
  field: "openTime" | "closeTime";
}

export default function BusinessHoursEditor({
  value,
  onChange,
  hasExistingServerHours = false,
}: BusinessHoursEditorProps) {
  const [expanded, setExpanded] = useState(Boolean(value));
  const [pickerTarget, setPickerTarget] = useState<PickerTarget | null>(null);
  const [commonOpen, setCommonOpen] = useState("10:00");
  const [commonClose, setCommonClose] = useState("20:00");
  const [commonPicker, setCommonPicker] = useState<"openTime" | "closeTime" | null>(null);

  const handleToggleConfigured = (enable: boolean) => {
    if (enable) {
      onChange(value ?? createDefaultBusinessHours(commonOpen, commonClose));
      setExpanded(true);
    } else if (!hasExistingServerHours) {
      // Backend has no remove-hours endpoint for persisted schedules; only allow clearing unsaved drafts.
      onChange(null);
      setExpanded(false);
    }
  };

  const updateDay = (
    day: BusinessDayKey,
    patch: Partial<{ isClosed: boolean; openTime: string | null; closeTime: string | null }>
  ) => {
    if (!value) return;
    const prev = value.days[day];
    const nextIsClosed = patch.isClosed !== undefined ? patch.isClosed : prev.isClosed;
    const nextDay = nextIsClosed
      ? createClosedDay()
      : {
          isClosed: false,
          openTime:
            patch.openTime !== undefined ? patch.openTime : prev.openTime || commonOpen,
          closeTime:
            patch.closeTime !== undefined ? patch.closeTime : prev.closeTime || commonClose,
        };
    onChange({
      timezone: BUSINESS_HOURS_TIMEZONE,
      days: {
        ...value.days,
        [day]: nextDay,
      },
    });
  };

  const handleApplySameToOpenDays = () => {
    if (!value || commonOpen === commonClose) return;
    const nextDays = { ...value.days };
    for (const day of BUSINESS_DAYS) {
      if (!nextDays[day].isClosed) {
        nextDays[day] = {
          isClosed: false,
          openTime: commonOpen,
          closeTime: commonClose,
        };
      }
    }
    onChange({
      timezone: BUSINESS_HOURS_TIMEZONE,
      days: nextDays,
    });
  };

  const activeTimeSelection = pickerTarget
    ? value?.days[pickerTarget.day][pickerTarget.field] || ""
    : commonPicker === "openTime"
    ? commonOpen
    : commonPicker === "closeTime"
    ? commonClose
    : "";

  return (
    <View style={styles.container}>
      <Pressable
        onPress={() => setExpanded((prev) => !prev)}
        style={styles.headerRow}
      >
        <View style={styles.headerLeft}>
          <Ionicons
            name="time-outline"
            size={16}
            color={MCONNECT_COLORS.navy}
          />
          <View style={{ flex: 1 }}>
            <Text style={styles.headerTitle}>Business Hours (Optional)</Text>
            <Text style={styles.headerSub}>
              {value
                ? "IST (Asia/Kolkata) · Minor edit (approval safe)"
                : "Hours not provided"}
            </Text>
          </View>
        </View>
        <Ionicons
          name={expanded ? "chevron-up" : "chevron-down"}
          size={18}
          color={MCONNECT_COLORS.textMuted}
        />
      </Pressable>

      {expanded ? (
        <View style={styles.body}>
          {!hasExistingServerHours ? (
            <View style={styles.toggleRow}>
              <Text style={styles.toggleLabel}>Set weekly opening hours</Text>
              <Switch
                value={Boolean(value)}
                onValueChange={handleToggleConfigured}
              />
            </View>
          ) : null}

          {!value ? (
            <Text style={styles.infoNote}>
              Chhode jane par public profile par &quot;Hours not provided&quot; dikhega
              — Closed nahi maana jayega.
            </Text>
          ) : (
            <>
              {/* Apply Same Hours helper */}
              <View style={styles.commonBox}>
                <Text style={styles.commonLabel}>
                  Common Timing (Apply to all open days)
                </Text>
                <View style={styles.commonRow}>
                  <Pressable
                    onPress={() => setCommonPicker("openTime")}
                    style={styles.timeBtn}
                  >
                    <Text style={styles.timeBtnText}>
                      {formatTime12Hour(commonOpen)}
                    </Text>
                  </Pressable>
                  <Text style={styles.toText}>to</Text>
                  <Pressable
                    onPress={() => setCommonPicker("closeTime")}
                    style={styles.timeBtn}
                  >
                    <Text style={styles.timeBtnText}>
                      {formatTime12Hour(commonClose)}
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={handleApplySameToOpenDays}
                    disabled={commonOpen === commonClose}
                    style={[
                      styles.applyBtn,
                      commonOpen === commonClose && styles.applyBtnDisabled,
                    ]}
                  >
                    <Text style={styles.applyBtnText}>Apply</Text>
                  </Pressable>
                </View>
                {commonOpen === commonClose ? (
                  <Text style={styles.errorText}>
                    Opening aur closing time same nahi ho sakte.
                  </Text>
                ) : isOvernightWindow(commonOpen, commonClose) ? (
                  <Text style={styles.overnightHint}>
                    Overnight timing: close time next day (IST) count hoga.
                  </Text>
                ) : null}
              </View>

              {/* Mon-Sun rows */}
              <View style={styles.daysList}>
                {BUSINESS_DAYS.map((day) => {
                  const entry = value.days[day];
                  const identical =
                    !entry.isClosed &&
                    entry.openTime &&
                    entry.closeTime &&
                    entry.openTime === entry.closeTime;
                  const overnight =
                    !entry.isClosed &&
                    isOvernightWindow(entry.openTime, entry.closeTime);

                  return (
                    <View key={day} style={styles.dayCard}>
                      <View style={styles.dayTop}>
                        <Text style={styles.dayName}>{DAY_LABELS[day].full}</Text>
                        <View style={styles.daySwitchWrap}>
                          <Text
                            style={[
                              styles.dayStateText,
                              entry.isClosed
                                ? styles.closedText
                                : styles.openText,
                            ]}
                          >
                            {entry.isClosed ? "Closed" : "Open"}
                          </Text>
                          <Switch
                            value={!entry.isClosed}
                            onValueChange={(isOpen) =>
                              updateDay(day, { isClosed: !isOpen })
                            }
                          />
                        </View>
                      </View>

                      {entry.isClosed ? (
                        <Text style={styles.dayClosedNote}>
                          Closed all day
                        </Text>
                      ) : (
                        <View style={styles.dayControls}>
                          <View style={styles.timePairRow}>
                            <Pressable
                              onPress={() =>
                                setPickerTarget({ day, field: "openTime" })
                              }
                              style={styles.dayTimeBtn}
                            >
                              <Text style={styles.timeHint}>Open</Text>
                              <Text style={styles.timeBtnText}>
                                {formatTime12Hour(entry.openTime) || "Select"}
                              </Text>
                            </Pressable>
                            <Pressable
                              onPress={() =>
                                setPickerTarget({ day, field: "closeTime" })
                              }
                              style={styles.dayTimeBtn}
                            >
                              <Text style={styles.timeHint}>Close</Text>
                              <Text style={styles.timeBtnText}>
                                {formatTime12Hour(entry.closeTime) || "Select"}
                              </Text>
                            </Pressable>
                          </View>

                          {identical ? (
                            <Text style={styles.errorText}>
                              Open aur close time identical nahi ho sakte.
                            </Text>
                          ) : overnight ? (
                            <Text style={styles.overnightHint}>
                              {formatDayHoursLabel(entry)}
                            </Text>
                          ) : null}
                        </View>
                      )}
                    </View>
                  );
                })}
              </View>
            </>
          )}
        </View>
      ) : null}

      {/* Mobile-friendly 12-hour Time Picker Modal */}
      <Modal
        visible={Boolean(pickerTarget || commonPicker)}
        transparent
        animationType="fade"
        onRequestClose={() => {
          setPickerTarget(null);
          setCommonPicker(null);
        }}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => {
            setPickerTarget(null);
            setCommonPicker(null);
          }}
        >
          <View style={styles.pickerSheet}>
            <View style={styles.pickerHeader}>
              <Text style={styles.pickerTitle}>
                {pickerTarget
                  ? `${DAY_LABELS[pickerTarget.day].full} · ${
                      pickerTarget.field === "openTime"
                        ? "Opening Time"
                        : "Closing Time"
                    }`
                  : commonPicker === "openTime"
                  ? "Common Opening Time"
                  : "Common Closing Time"}
              </Text>
              <Pressable
                onPress={() => {
                  setPickerTarget(null);
                  setCommonPicker(null);
                }}
              >
                <Ionicons name="close" size={20} color={MCONNECT_COLORS.text} />
              </Pressable>
            </View>
            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.pickerList}
            >
              {TIME_PICKER_OPTIONS.map((hhmm) => {
                const selected = hhmm === activeTimeSelection;
                return (
                  <Pressable
                    key={hhmm}
                    onPress={() => {
                      if (pickerTarget) {
                        updateDay(pickerTarget.day, {
                          [pickerTarget.field]: hhmm,
                        });
                        setPickerTarget(null);
                      } else if (commonPicker === "openTime") {
                        setCommonOpen(hhmm);
                        setCommonPicker(null);
                      } else if (commonPicker === "closeTime") {
                        setCommonClose(hhmm);
                        setCommonPicker(null);
                      }
                    }}
                    style={[
                      styles.pickerOption,
                      selected && styles.pickerOptionActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.pickerOptionText,
                        selected && styles.pickerOptionTextActive,
                      ]}
                    >
                      {formatTime12Hour(hhmm)} ({hhmm})
                    </Text>
                    {selected ? (
                      <Ionicons
                        name="checkmark"
                        size={16}
                        color={MCONNECT_COLORS.gold}
                      />
                    ) : null}
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderWidth: 1,
    borderColor: MCONNECT_COLORS.border,
    borderRadius: 12,
    backgroundColor: "#F8FAFC",
    overflow: "hidden",
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 12,
    gap: 10,
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flex: 1,
  },
  headerTitle: {
    fontSize: 13,
    fontWeight: "800",
    color: MCONNECT_COLORS.navy,
  },
  headerSub: {
    fontSize: 11,
    color: MCONNECT_COLORS.textMuted,
    marginTop: 1,
  },
  body: {
    paddingHorizontal: 12,
    paddingBottom: 12,
    gap: 10,
    borderTopWidth: 1,
    borderTopColor: MCONNECT_COLORS.border,
    paddingTop: 10,
  },
  toggleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  toggleLabel: {
    fontSize: 12.5,
    fontWeight: "700",
    color: MCONNECT_COLORS.text,
  },
  infoNote: {
    fontSize: 11.5,
    color: MCONNECT_COLORS.textSecondary,
    lineHeight: 16,
  },
  commonBox: {
    backgroundColor: MCONNECT_COLORS.white,
    borderWidth: 1,
    borderColor: MCONNECT_COLORS.goldBorder,
    borderRadius: 10,
    padding: 10,
    gap: 6,
  },
  commonLabel: {
    fontSize: 11,
    fontWeight: "700",
    color: "#92400E",
  },
  commonRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  timeBtn: {
    flex: 1,
    borderWidth: 1,
    borderColor: "#CBD5E1",
    borderRadius: 8,
    paddingVertical: 7,
    paddingHorizontal: 8,
    backgroundColor: "#F8FAFC",
    alignItems: "center",
  },
  timeBtnText: {
    fontSize: 12,
    fontWeight: "700",
    color: MCONNECT_COLORS.navy,
  },
  toText: {
    fontSize: 11,
    color: MCONNECT_COLORS.textMuted,
    fontWeight: "600",
  },
  applyBtn: {
    backgroundColor: MCONNECT_COLORS.navy,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  applyBtnDisabled: {
    opacity: 0.45,
  },
  applyBtnText: {
    fontSize: 11.5,
    fontWeight: "800",
    color: MCONNECT_COLORS.gold,
  },
  daysList: {
    gap: 8,
  },
  dayCard: {
    backgroundColor: MCONNECT_COLORS.white,
    borderWidth: 1,
    borderColor: MCONNECT_COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 6,
  },
  dayTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  dayName: {
    fontSize: 12.5,
    fontWeight: "700",
    color: MCONNECT_COLORS.text,
  },
  daySwitchWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  dayStateText: {
    fontSize: 11,
    fontWeight: "700",
  },
  openText: {
    color: MCONNECT_COLORS.whatsapp,
  },
  closedText: {
    color: MCONNECT_COLORS.danger,
  },
  dayClosedNote: {
    fontSize: 11.5,
    color: MCONNECT_COLORS.textMuted,
    fontStyle: "italic",
  },
  dayControls: {
    gap: 4,
  },
  timePairRow: {
    flexDirection: "row",
    gap: 8,
  },
  dayTimeBtn: {
    flex: 1,
    borderWidth: 1,
    borderColor: "#CBD5E1",
    borderRadius: 8,
    paddingVertical: 6,
    paddingHorizontal: 10,
    backgroundColor: "#F8FAFC",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  timeHint: {
    fontSize: 10.5,
    color: MCONNECT_COLORS.textMuted,
    fontWeight: "600",
  },
  overnightHint: {
    fontSize: 11,
    color: "#92400E",
    fontWeight: "600",
  },
  errorText: {
    fontSize: 11,
    color: MCONNECT_COLORS.danger,
    fontWeight: "600",
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(2,6,23,0.55)",
    justifyContent: "center",
    padding: 20,
  },
  pickerSheet: {
    backgroundColor: MCONNECT_COLORS.white,
    borderRadius: 16,
    maxHeight: "65%",
    overflow: "hidden",
  },
  pickerHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 14,
    borderBottomWidth: 1,
    borderBottomColor: MCONNECT_COLORS.border,
  },
  pickerTitle: {
    fontSize: 14,
    fontWeight: "800",
    color: MCONNECT_COLORS.navy,
  },
  pickerList: {
    padding: 8,
    gap: 4,
  },
  pickerOption: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 8,
  },
  pickerOptionActive: {
    backgroundColor: MCONNECT_COLORS.navy,
  },
  pickerOptionText: {
    fontSize: 13,
    fontWeight: "600",
    color: MCONNECT_COLORS.text,
  },
  pickerOptionTextActive: {
    color: MCONNECT_COLORS.gold,
    fontWeight: "800",
  },
});

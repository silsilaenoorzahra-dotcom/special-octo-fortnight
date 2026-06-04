// Shared UI primitives for Zenith.

import { Ionicons } from "@expo/vector-icons";
import { ReactNode } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View, ViewStyle } from "react-native";

import { MoodKey, colors, moodMeta, radius, shadows, spacing, typography } from "./theme";

export function Card({
  children,
  style,
  testID,
}: {
  children: ReactNode;
  style?: ViewStyle | ViewStyle[];
  testID?: string;
}) {
  return (
    <View style={[styles.card, style]} testID={testID}>
      {children}
    </View>
  );
}

export function MoodChip({
  mood,
  size = "md",
  testID,
}: {
  mood: MoodKey;
  size?: "sm" | "md";
  testID?: string;
}) {
  const meta = moodMeta[mood];
  const isSm = size === "sm";
  return (
    <View
      testID={testID}
      style={[
        styles.moodChip,
        { backgroundColor: meta.tint, paddingHorizontal: isSm ? 10 : 14, paddingVertical: isSm ? 5 : 7 },
      ]}
    >
      <Text style={[styles.moodEmoji, { fontSize: isSm ? 13 : 15 }]}>{meta.emoji}</Text>
      <Text
        style={[
          styles.moodLabel,
          { color: meta.color, fontSize: isSm ? 12 : 13 },
        ]}
      >
        {meta.label}
      </Text>
    </View>
  );
}

export function PrimaryButton({
  label,
  onPress,
  loading,
  testID,
  icon,
  disabled,
}: {
  label: string;
  onPress: () => void;
  loading?: boolean;
  testID?: string;
  icon?: keyof typeof Ionicons.glyphMap;
  disabled?: boolean;
}) {
  const isDisabled = disabled || loading;
  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      testID={testID}
      style={({ pressed }) => [
        styles.primaryBtn,
        isDisabled && { opacity: 0.5 },
        pressed && !isDisabled && { transform: [{ scale: 0.98 }], opacity: 0.92 },
      ]}
    >
      {loading ? (
        <ActivityIndicator color="#fff" />
      ) : (
        <>
          {icon ? <Ionicons name={icon} size={18} color="#fff" style={{ marginRight: 8 }} /> : null}
          <Text style={styles.primaryBtnLabel}>{label}</Text>
        </>
      )}
    </Pressable>
  );
}

export function SecondaryButton({
  label,
  onPress,
  testID,
  icon,
}: {
  label: string;
  onPress: () => void;
  testID?: string;
  icon?: keyof typeof Ionicons.glyphMap;
}) {
  return (
    <Pressable
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [
        styles.secondaryBtn,
        pressed && { backgroundColor: "#DCE6D8" },
      ]}
    >
      {icon ? <Ionicons name={icon} size={18} color={colors.primary} style={{ marginRight: 8 }} /> : null}
      <Text style={styles.secondaryBtnLabel}>{label}</Text>
    </Pressable>
  );
}

export function SectionTitle({ children }: { children: ReactNode }) {
  return <Text style={styles.sectionTitle}>{children}</Text>;
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.card,
  },
  moodChip: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: radius.pill,
    alignSelf: "flex-start",
    flexShrink: 0,
  },
  moodEmoji: { marginRight: 5 },
  moodLabel: { fontWeight: "700", letterSpacing: 0.2 },
  primaryBtn: {
    backgroundColor: colors.primary,
    borderRadius: radius.pill,
    paddingVertical: 16,
    paddingHorizontal: spacing.lg,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
  },
  primaryBtnLabel: { color: "#fff", fontSize: 16, fontWeight: "700", letterSpacing: 0.2 },
  secondaryBtn: {
    backgroundColor: colors.primaryLight,
    borderRadius: radius.pill,
    paddingVertical: 14,
    paddingHorizontal: spacing.lg,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
  },
  secondaryBtnLabel: { color: colors.primary, fontSize: 15, fontWeight: "600" },
  sectionTitle: {
    ...typography.micro,
    color: colors.textSecondary,
    textTransform: "uppercase",
    marginBottom: spacing.md,
  },
});

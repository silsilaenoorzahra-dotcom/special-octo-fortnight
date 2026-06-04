import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { KeyboardAwareScrollView, KeyboardStickyView } from "react-native-keyboard-controller";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

import { journalStore } from "@/src/store";
import { colors, radius, spacing, typography } from "@/src/theme";

const PROMPTS = [
  "What softened your shoulders today?",
  "What's living rent-free in your head?",
  "Where did your energy go?",
  "What did you almost not notice?",
  "What deserves more grace right now?",
];

function pickPrompt(): string {
  return PROMPTS[Math.floor(Math.random() * PROMPTS.length)]!;
}

function todayHeader(): string {
  return new Date().toLocaleDateString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
}

export default function ComposerScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [prompt] = useState<string>(pickPrompt);

  const wordCount = text.trim() ? text.trim().split(/\s+/).length : 0;
  const canSave = text.trim().length >= 4 && !busy;

  async function onSave() {
    if (!canSave) return;
    setBusy(true);
    setError(null);
    try {
      const entry = await journalStore.addEntry(text.trim());
      router.replace(`/entry/${entry.id}?fresh=1`);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Could not save entry");
      setBusy(false);
    }
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <SafeAreaView edges={["top"]} style={{ backgroundColor: colors.background }}>
        <View style={styles.topBar}>
          <Pressable
            testID="composer-cancel"
            onPress={() => router.back()}
            style={styles.iconBtn}
            disabled={busy}
          >
            <Ionicons name="close" size={22} color={colors.textPrimary} />
          </Pressable>
          <View>
            <Text style={styles.topTitle}>New entry</Text>
            <Text style={styles.topMeta}>{todayHeader()}</Text>
          </View>
          <View style={styles.iconBtn} />
        </View>
      </SafeAreaView>

      <KeyboardAwareScrollView
        contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingBottom: 200 }}
        bottomOffset={120}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.promptCard}>
          <Ionicons name="leaf-outline" size={16} color={colors.primary} />
          <Text style={styles.promptText}>{prompt}</Text>
        </View>

        <TextInput
          testID="composer-input"
          value={text}
          onChangeText={setText}
          placeholder="Pour it out. Zenith reads with care…"
          placeholderTextColor={colors.textMuted}
          style={styles.input}
          multiline
          textAlignVertical="top"
          autoFocus
          editable={!busy}
        />

        {error ? (
          <View style={styles.errorBox} testID="composer-error">
            <Ionicons name="alert-circle" size={16} color={colors.danger} />
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}
      </KeyboardAwareScrollView>

      <KeyboardStickyView offset={{ closed: 0, opened: 0 }}>
        <View
          style={[
            styles.footer,
            { paddingBottom: Math.max(insets.bottom, spacing.md) },
          ]}
        >
          <Text style={styles.wordCount} testID="composer-word-count">
            {wordCount} {wordCount === 1 ? "word" : "words"}
          </Text>
          <Pressable
            testID="composer-save"
            onPress={onSave}
            disabled={!canSave}
            style={({ pressed }) => [
              styles.saveBtn,
              !canSave && { opacity: 0.4 },
              pressed && canSave && { transform: [{ scale: 0.98 }] },
            ]}
          >
            {busy ? (
              <>
                <ActivityIndicator color="#fff" size="small" />
                <Text style={styles.saveLabel}>Reflecting…</Text>
              </>
            ) : (
              <>
                <Ionicons name="sparkles" size={16} color="#fff" />
                <Text style={styles.saveLabel}>Save & reflect</Text>
              </>
            )}
          </Pressable>
        </View>
      </KeyboardStickyView>
    </View>
  );
}

const styles = StyleSheet.create({
  topBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
  },
  iconBtn: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  topTitle: { ...typography.h3, color: colors.textPrimary, textAlign: "center" },
  topMeta: { ...typography.caption, color: colors.textSecondary, textAlign: "center", marginTop: 2 },
  promptCard: {
    flexDirection: "row",
    gap: 8,
    backgroundColor: colors.primaryLight,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    borderRadius: radius.md,
    alignItems: "center",
    marginBottom: spacing.md,
  },
  promptText: { ...typography.body, color: colors.primary, fontWeight: "600", flex: 1 },
  input: {
    minHeight: 320,
    fontSize: 19,
    lineHeight: 30,
    color: colors.textPrimary,
    paddingVertical: spacing.md,
  },
  errorBox: { flexDirection: "row", gap: 8, alignItems: "center", padding: spacing.md, backgroundColor: "#FBE7E2", borderRadius: radius.md, marginTop: spacing.md },
  errorText: { color: colors.danger, fontSize: 13, flex: 1 },
  footer: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    backgroundColor: colors.background,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  wordCount: { ...typography.caption, color: colors.textSecondary },
  saveBtn: {
    flexDirection: "row",
    gap: 8,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.primary,
    paddingHorizontal: 22,
    paddingVertical: 14,
    borderRadius: radius.pill,
  },
  saveLabel: { color: "#fff", fontSize: 15, fontWeight: "700" },
});

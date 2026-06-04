import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

import { JournalEntry, api } from "@/src/api";
import { journalStore } from "@/src/store";
import { colors, moodMeta, radius, shadows, spacing, typography } from "@/src/theme";
import { Card, MoodChip } from "@/src/ui";

export default function EntryDetailScreen() {
  const { id, fresh } = useLocalSearchParams<{ id: string; fresh?: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [entry, setEntry] = useState<JournalEntry | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const e = await api.getEntry(String(id));
        if (!cancelled) setEntry(e);
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : "Could not load entry");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [id]);

  async function onDelete() {
    if (!entry) return;
    try {
      await journalStore.remove(entry.id);
      router.back();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete entry");
    }
  }

  if (loading) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  if (error || !entry) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <Text style={styles.errorText}>{error || "Entry not found"}</Text>
        <Pressable testID="entry-back-error" style={styles.backChip} onPress={() => router.back()}>
          <Text style={styles.backChipLabel}>Go back</Text>
        </Pressable>
      </View>
    );
  }

  const meta = moodMeta[entry.analysis.mood];
  const date = new Date(entry.created_at);
  const dateLabel = date.toLocaleDateString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
  const time = date.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <SafeAreaView edges={["top"]} style={{ backgroundColor: colors.background }}>
        <View style={styles.topBar}>
          <Pressable testID="entry-back" onPress={() => router.back()} style={styles.iconBtn}>
            <Ionicons name="chevron-back" size={22} color={colors.textPrimary} />
          </Pressable>
          <Text style={styles.topTitle}>Reflection</Text>
          <Pressable testID="entry-delete" onPress={onDelete} style={styles.iconBtn}>
            <Ionicons name="trash-outline" size={20} color={colors.danger} />
          </Pressable>
        </View>
      </SafeAreaView>

      <ScrollView
        contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingBottom: insets.bottom + 60 }}
        showsVerticalScrollIndicator={false}
      >
        {fresh ? (
          <View style={styles.freshBanner} testID="entry-fresh-banner">
            <Ionicons name="sparkles" size={14} color={colors.primary} />
            <Text style={styles.freshLabel}>Zenith just reflected with you.</Text>
          </View>
        ) : null}

        <Text style={styles.dateLabel}>{dateLabel}</Text>
        <Text style={styles.timeLabel}>{time}</Text>

        <View style={styles.moodRow}>
          <MoodChip mood={entry.analysis.mood} testID="entry-mood-chip" />
          <View style={[styles.scoreBadge, { backgroundColor: meta.tint }]}>
            <Text style={[styles.scoreNum, { color: meta.color }]}>{entry.analysis.mood_score}</Text>
            <Text style={styles.scoreOf}>/10</Text>
          </View>
        </View>

        <Card style={{ marginBottom: spacing.lg }}>
          <Text style={styles.entryText}>{entry.text}</Text>
        </Card>

        <Card style={[styles.insightCard, { backgroundColor: meta.tint }] }>
          <View style={styles.insightHead}>
            <Ionicons name="sparkles" size={16} color={meta.color} />
            <Text style={[styles.insightTitle, { color: meta.color }]}>Zenith's reflection</Text>
          </View>
          <Text style={styles.insightBody}>{entry.analysis.insight}</Text>
        </Card>

        <Card style={styles.affirmCard} testID="entry-affirmation">
          <Text style={styles.affirmEyebrow}>Affirmation</Text>
          <Text style={styles.affirmText}>“{entry.analysis.affirmation}”</Text>
        </Card>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: spacing.lg },
  errorText: { ...typography.body, color: colors.danger, textAlign: "center", marginBottom: spacing.md },
  backChip: { paddingHorizontal: 18, paddingVertical: 10, borderRadius: radius.pill, backgroundColor: colors.primary },
  backChipLabel: { color: "#fff", fontWeight: "700" },
  topBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
  },
  iconBtn: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  topTitle: { ...typography.h3, color: colors.textPrimary },
  freshBanner: { flexDirection: "row", gap: 8, alignItems: "center", padding: spacing.sm, backgroundColor: colors.primaryLight, borderRadius: radius.md, marginBottom: spacing.md },
  freshLabel: { color: colors.primary, fontSize: 13, fontWeight: "600" },
  dateLabel: { ...typography.h2, color: colors.textPrimary, marginTop: spacing.sm },
  timeLabel: { ...typography.caption, color: colors.textSecondary, marginTop: 4, marginBottom: spacing.md },
  moodRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm, marginBottom: spacing.lg },
  scoreBadge: { flexDirection: "row", alignItems: "baseline", paddingHorizontal: 14, paddingVertical: 6, borderRadius: radius.pill },
  scoreNum: { fontSize: 18, fontWeight: "800" },
  scoreOf: { fontSize: 12, color: colors.textSecondary, marginLeft: 2, fontWeight: "600" },
  entryText: { ...typography.bodyLg, color: colors.textPrimary, lineHeight: 30 },
  insightCard: { marginBottom: spacing.md, ...shadows.card, borderColor: "transparent" },
  insightHead: { flexDirection: "row", gap: 6, alignItems: "center", marginBottom: spacing.sm },
  insightTitle: { ...typography.micro, textTransform: "uppercase" },
  insightBody: { ...typography.body, color: colors.textPrimary, lineHeight: 24 },
  affirmCard: {
    backgroundColor: colors.accentSoft,
    borderColor: "transparent",
    marginBottom: spacing.md,
  },
  affirmEyebrow: { ...typography.micro, color: colors.accentWarm, textTransform: "uppercase", marginBottom: 8 },
  affirmText: { ...typography.h3, color: colors.textPrimary, fontStyle: "italic", lineHeight: 28 },
});

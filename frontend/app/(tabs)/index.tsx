import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

import { InsightsStats, JournalEntry, api } from "@/src/api";
import { journalStore, useJournal } from "@/src/store";
import { colors, moodMeta, radius, shadows, spacing, typography } from "@/src/theme";
import { Card, MoodChip, SectionTitle } from "@/src/ui";

function greeting(): string {
  const h = new Date().getHours();
  if (h < 5) return "Late night, friend";
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  if (h < 21) return "Good evening";
  return "Good night";
}

function formatDateHeader(d = new Date()): string {
  return d.toLocaleDateString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
}

function todayKey() {
  return new Date().toISOString().slice(0, 10);
}

export default function TodayScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { entries, loading, loaded } = useJournal();
  const [stats, setStats] = useState<InsightsStats | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const todays = entries.filter((e) => e.date === todayKey());
  const latestToday: JournalEntry | undefined = todays[0];
  const recent = entries.slice(0, 5);

  const loadStats = useCallback(async () => {
    try {
      const s = await api.stats();
      setStats(s);
    } catch {
      /* ignore — stats card simply collapses */
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      journalStore.refresh();
      loadStats();
    }, [loadStats]),
  );

  useEffect(() => {
    if (!loaded) journalStore.refresh();
  }, [loaded]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([journalStore.refresh(), loadStats()]);
    setRefreshing(false);
  }, [loadStats]);

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <SafeAreaView edges={["top"]} style={{ backgroundColor: colors.background }} />
      <ScrollView
        testID="today-scroll"
        contentContainerStyle={{
          paddingHorizontal: spacing.lg,
          paddingBottom: insets.bottom + 120,
        }}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
        }
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <Text style={styles.dateLabel} testID="today-date">{formatDateHeader()}</Text>
          <Text style={styles.greeting} testID="today-greeting">{greeting()}.</Text>
        </View>

        {stats && stats.total_entries > 0 ? (
          <View style={styles.streakRow}>
            <View style={styles.streakChip} testID="streak-chip">
              <Ionicons name="flame" size={14} color={colors.accentWarm} />
              <Text style={styles.streakChipLabel}>
                {stats.current_streak}-day streak
              </Text>
            </View>
            <View style={[styles.streakChip, { backgroundColor: colors.primaryLight }]}>
              <Ionicons name="book" size={14} color={colors.primary} />
              <Text style={[styles.streakChipLabel, { color: colors.primary }]}>
                {stats.total_entries} {stats.total_entries === 1 ? "entry" : "entries"}
              </Text>
            </View>
          </View>
        ) : null}

        <Pressable
          onPress={() => router.push("/composer")}
          testID="today-mood-card"
          style={({ pressed }) => [
            styles.heroCard,
            pressed && { transform: [{ scale: 0.985 }] },
            latestToday ? { backgroundColor: moodMeta[latestToday.analysis.mood].tint } : null,
          ]}
        >
          {latestToday ? (
            <>
              <View style={styles.heroHeader}>
                <Text style={styles.heroLabel}>Today's mood</Text>
                <MoodChip mood={latestToday.analysis.mood} size="sm" />
              </View>
              <Text style={styles.heroScore}>
                {latestToday.analysis.mood_score}
                <Text style={styles.heroScoreOutOf}>/10</Text>
              </Text>
              <Text style={styles.heroAffirmation} numberOfLines={3}>
                “{latestToday.analysis.affirmation}”
              </Text>
              <View style={styles.heroFooter}>
                <Text style={styles.heroFooterLink}>Add another reflection →</Text>
              </View>
            </>
          ) : (
            <>
              <Text style={styles.heroLabel}>Today</Text>
              <Text style={styles.heroPrompt}>
                How is your heart today?
              </Text>
              <Text style={styles.heroSubtitle}>
                A few honest sentences. Zenith will listen, reflect, and gently
                guide.
              </Text>
              <View style={styles.heroCta} testID="hero-write-cta">
                <Ionicons name="create-outline" size={18} color="#fff" />
                <Text style={styles.heroCtaLabel}>Write today's entry</Text>
              </View>
            </>
          )}
        </Pressable>

        <SectionTitle>Recent reflections</SectionTitle>
        {loading && !loaded ? (
          <Card>
            <ActivityIndicator color={colors.primary} />
          </Card>
        ) : recent.length === 0 ? (
          <Card testID="empty-state">
            <Text style={styles.emptyTitle}>Your story starts here.</Text>
            <Text style={styles.emptyBody}>
              Tap the card above and write your first entry. Even one line counts.
            </Text>
          </Card>
        ) : (
          recent.map((entry) => <EntryRow key={entry.id} entry={entry} onPress={() => router.push(`/entry/${entry.id}`)} />)
        )}
      </ScrollView>

      <Pressable
        testID="open-composer-fab"
        onPress={() => router.push("/composer")}
        style={({ pressed }) => [
          styles.fab,
          { bottom: insets.bottom + 80 },
          pressed && { transform: [{ scale: 0.94 }] },
        ]}
      >
        <Ionicons name="add" size={28} color="#fff" />
      </Pressable>
    </View>
  );
}

function EntryRow({ entry, onPress }: { entry: JournalEntry; onPress: () => void }) {
  const meta = moodMeta[entry.analysis.mood];
  const date = new Date(entry.created_at);
  const dateLabel = date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
  return (
    <Pressable
      testID={`entry-row-${entry.id}`}
      onPress={onPress}
      style={({ pressed }) => [
        styles.entryRow,
        pressed && { backgroundColor: colors.primaryLight },
      ]}
    >
      <View style={[styles.entryDot, { backgroundColor: meta.color }]} />
      <View style={{ flex: 1 }}>
        <View style={styles.entryHead}>
          <Text style={styles.entryDate}>{dateLabel}</Text>
          <MoodChip mood={entry.analysis.mood} size="sm" />
        </View>
        <Text numberOfLines={2} style={styles.entryPreview}>
          {entry.text}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  header: { paddingTop: spacing.md, marginBottom: spacing.lg },
  dateLabel: { ...typography.caption, color: colors.textSecondary, marginBottom: 4 },
  greeting: { ...typography.display, color: colors.textPrimary },
  streakRow: { flexDirection: "row", gap: spacing.sm, marginBottom: spacing.lg },
  streakChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: colors.accentSoft,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radius.pill,
  },
  streakChipLabel: { fontSize: 12, fontWeight: "700", color: colors.accentWarm, letterSpacing: 0.2 },
  heroCard: {
    backgroundColor: colors.primary,
    borderRadius: radius.xl,
    padding: spacing.lg + 4,
    marginBottom: spacing.xl,
    ...shadows.card,
  },
  heroHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  heroLabel: { ...typography.micro, color: colors.textSecondary, textTransform: "uppercase" },
  heroPrompt: { ...typography.h1, color: colors.surface, marginTop: spacing.sm, marginBottom: spacing.sm },
  heroSubtitle: { ...typography.body, color: "rgba(255,255,255,0.85)", marginBottom: spacing.lg },
  heroCta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    alignSelf: "flex-start",
    backgroundColor: "rgba(255,255,255,0.18)",
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: radius.pill,
  },
  heroCtaLabel: { color: "#fff", fontSize: 14, fontWeight: "700" },
  heroScore: { ...typography.display, fontSize: 56, color: colors.textPrimary, marginTop: spacing.md, fontWeight: "800" },
  heroScoreOutOf: { fontSize: 22, color: colors.textSecondary, fontWeight: "600" },
  heroAffirmation: { ...typography.bodyLg, color: colors.textPrimary, fontStyle: "italic", marginTop: spacing.sm },
  heroFooter: { marginTop: spacing.md },
  heroFooterLink: { color: colors.textSecondary, fontWeight: "600", fontSize: 13 },
  emptyTitle: { ...typography.h3, color: colors.textPrimary, marginBottom: 6 },
  emptyBody: { ...typography.body, color: colors.textSecondary },
  entryRow: {
    flexDirection: "row",
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.md,
    marginBottom: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  entryDot: { width: 6, height: "100%", borderRadius: 3, marginRight: spacing.md, minHeight: 48 },
  entryHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 4 },
  entryDate: { ...typography.caption, color: colors.textSecondary },
  entryPreview: { ...typography.body, color: colors.textPrimary, lineHeight: 22 },
  fab: {
    position: "absolute",
    right: spacing.lg,
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
    ...shadows.fab,
  },
});

import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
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

import { InsightsStats, MoodKey, WeeklySummary, api } from "@/src/api";
import { colors, moodMeta, radius, shadows, spacing, typography } from "@/src/theme";
import { Card, SectionTitle } from "@/src/ui";

const MOODS: MoodKey[] = ["joyful", "content", "neutral", "anxious", "sad", "angry"];

function startOfCalendar(month: Date): Date {
  // First visible cell in the calendar grid (Sunday-based week).
  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  first.setDate(first.getDate() - first.getDay());
  return first;
}

function fmtKey(d: Date): string {
  // Local YYYY-MM-DD — aligned with backend that uses UTC `.date`.
  // We use UTC here to match server-side bucketing.
  return d.toISOString().slice(0, 10);
}

export default function InsightsScreen() {
  const insets = useSafeAreaInsets();
  const [stats, setStats] = useState<InsightsStats | null>(null);
  const [summary, setSummary] = useState<WeeklySummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [month, setMonth] = useState<Date>(() => new Date());

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const s = await api.stats();
      setStats(s);
    } finally {
      setLoading(false);
    }
  }, []);

  const loadSummary = useCallback(async () => {
    setSummaryLoading(true);
    try {
      const s = await api.weekly();
      setSummary(s);
    } catch {
      setSummary(null);
    } finally {
      setSummaryLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  const totalMood = stats ? Object.values(stats.mood_distribution).reduce((a, b) => a + b, 0) : 0;

  // Build a 6-week grid (42 days) for the chosen month.
  const gridStart = startOfCalendar(month);
  const days: Date[] = [];
  for (let i = 0; i < 42; i++) {
    const d = new Date(gridStart);
    d.setDate(d.getDate() + i);
    days.push(d);
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <SafeAreaView edges={["top"]} style={{ backgroundColor: colors.background }} />
      <ScrollView
        testID="insights-scroll"
        contentContainerStyle={{
          paddingHorizontal: spacing.lg,
          paddingBottom: insets.bottom + 100,
        }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
        }
      >
        <View style={styles.header}>
          <Text style={styles.title}>Insights</Text>
          <Text style={styles.subtitle}>How your weeks really feel.</Text>
        </View>

        {loading && !stats ? (
          <Card>
            <ActivityIndicator color={colors.primary} />
          </Card>
        ) : stats ? (
          <View style={styles.statRow}>
            <StatCard label="Current streak" value={`${stats.current_streak}d`} icon="flame" tint={colors.accentSoft} color={colors.accentWarm} />
            <StatCard label="Best streak" value={`${stats.longest_streak}d`} icon="trophy" tint={colors.primaryLight} color={colors.primary} />
            <StatCard label="Entries" value={`${stats.total_entries}`} icon="book" tint="#EEE7DC" color={colors.textPrimary} />
          </View>
        ) : null}

        <SectionTitle>Mood calendar</SectionTitle>
        <Card testID="mood-calendar">
          <View style={styles.calHeader}>
            <Pressable
              testID="cal-prev"
              onPress={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}
              style={styles.calNavBtn}
            >
              <Ionicons name="chevron-back" size={18} color={colors.textSecondary} />
            </Pressable>
            <Text style={styles.calMonth}>
              {month.toLocaleDateString(undefined, { month: "long", year: "numeric" })}
            </Text>
            <Pressable
              testID="cal-next"
              onPress={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}
              style={styles.calNavBtn}
            >
              <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
            </Pressable>
          </View>
          <View style={styles.calWeek}>
            {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => (
              <Text key={i} style={styles.calWeekLabel}>{d}</Text>
            ))}
          </View>
          <View style={styles.calGrid}>
            {days.map((d) => {
              const key = fmtKey(d);
              const entry = stats?.calendar[key];
              const inMonth = d.getMonth() === month.getMonth();
              const meta = entry ? moodMeta[entry.mood] : null;
              return (
                <View key={key + d.getDate()} style={styles.calCellWrap}>
                  <View
                    style={[
                      styles.calCell,
                      meta ? { backgroundColor: meta.color } : { backgroundColor: colors.primaryLight, opacity: inMonth ? 0.6 : 0.25 },
                    ]}
                  >
                    <Text
                      style={[
                        styles.calCellLabel,
                        meta ? { color: "#fff" } : { color: inMonth ? colors.textSecondary : colors.textMuted },
                      ]}
                    >
                      {d.getDate()}
                    </Text>
                  </View>
                </View>
              );
            })}
          </View>
        </Card>

        <SectionTitle>Mood distribution</SectionTitle>
        <Card testID="mood-distribution">
          {totalMood === 0 ? (
            <Text style={styles.emptyText}>No moods to chart yet.</Text>
          ) : (
            MOODS.map((m) => {
              const count = stats?.mood_distribution[m] ?? 0;
              const pct = totalMood ? (count / totalMood) * 100 : 0;
              const meta = moodMeta[m];
              return (
                <View key={m} style={styles.barRow}>
                  <Text style={styles.barLabel}>
                    {meta.emoji} {meta.label}
                  </Text>
                  <View style={styles.barTrack}>
                    <View style={[styles.barFill, { width: `${pct}%`, backgroundColor: meta.color }]} />
                  </View>
                  <Text style={styles.barCount}>{count}</Text>
                </View>
              );
            })
          )}
        </Card>

        <SectionTitle>Weekly reflection</SectionTitle>
        <Card testID="weekly-summary-card" style={styles.weeklyCard}>
          {summary ? (
            <>
              <Text style={styles.weeklyHeadline}>{summary.headline}</Text>
              {summary.average_score != null ? (
                <Text style={styles.weeklyMeta}>
                  Average mood: {summary.average_score.toFixed(1)}/10 · {summary.entry_count} entries
                </Text>
              ) : null}
              {summary.themes.length > 0 ? (
                <View style={styles.themeRow}>
                  {summary.themes.map((t, i) => (
                    <View key={i} style={styles.themeChip}>
                      <Text style={styles.themeChipLabel}>{t}</Text>
                    </View>
                  ))}
                </View>
              ) : null}
              <View style={styles.suggestionRow}>
                <Ionicons name="sparkles" size={16} color={colors.primary} />
                <Text style={styles.suggestionText}>{summary.suggestion}</Text>
              </View>
            </>
          ) : (
            <>
              <Text style={styles.weeklyHeadline}>Get a gentle reflection on your week.</Text>
              <Text style={styles.weeklyMeta}>
                Zenith reads your last 7 days and shares themes & a kind next step.
              </Text>
            </>
          )}
          <Pressable
            testID="generate-weekly-btn"
            onPress={loadSummary}
            disabled={summaryLoading}
            style={({ pressed }) => [
              styles.weeklyBtn,
              summaryLoading && { opacity: 0.6 },
              pressed && { transform: [{ scale: 0.98 }] },
            ]}
          >
            {summaryLoading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <>
                <Ionicons name="leaf" size={16} color="#fff" />
                <Text style={styles.weeklyBtnLabel}>
                  {summary ? "Regenerate" : "Generate reflection"}
                </Text>
              </>
            )}
          </Pressable>
        </Card>
      </ScrollView>
    </View>
  );
}

function StatCard({
  label,
  value,
  icon,
  tint,
  color,
}: {
  label: string;
  value: string;
  icon: keyof typeof Ionicons.glyphMap;
  tint: string;
  color: string;
}) {
  return (
    <View style={[styles.stat, { backgroundColor: tint }]}>
      <Ionicons name={icon} size={16} color={color} />
      <Text style={[styles.statValue, { color }]}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { paddingTop: spacing.md, marginBottom: spacing.lg },
  title: { ...typography.h1, color: colors.textPrimary },
  subtitle: { ...typography.body, color: colors.textSecondary, marginTop: 4 },
  statRow: { flexDirection: "row", gap: spacing.sm, marginBottom: spacing.xl },
  stat: {
    flex: 1,
    padding: spacing.md,
    borderRadius: radius.lg,
    alignItems: "flex-start",
    gap: 4,
  },
  statValue: { fontSize: 22, fontWeight: "800", marginTop: 4 },
  statLabel: { fontSize: 11, fontWeight: "600", color: colors.textSecondary, letterSpacing: 0.3, textTransform: "uppercase" },
  calHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: spacing.md },
  calNavBtn: { width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center", backgroundColor: colors.primaryLight },
  calMonth: { ...typography.h3, color: colors.textPrimary },
  calWeek: { flexDirection: "row", marginBottom: spacing.sm },
  calWeekLabel: { flex: 1, textAlign: "center", fontSize: 11, fontWeight: "700", color: colors.textMuted, letterSpacing: 0.5 },
  calGrid: { flexDirection: "row", flexWrap: "wrap" },
  calCellWrap: { width: `${100 / 7}%`, padding: 2 },
  calCell: { aspectRatio: 1, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  calCellLabel: { fontSize: 12, fontWeight: "600" },
  emptyText: { ...typography.body, color: colors.textSecondary },
  barRow: { flexDirection: "row", alignItems: "center", marginBottom: spacing.sm },
  barLabel: { width: 110, fontSize: 13, color: colors.textPrimary, fontWeight: "600" },
  barTrack: { flex: 1, height: 10, backgroundColor: colors.primaryLight, borderRadius: 5, marginHorizontal: spacing.sm, overflow: "hidden" },
  barFill: { height: "100%", borderRadius: 5 },
  barCount: { width: 24, textAlign: "right", fontSize: 13, fontWeight: "700", color: colors.textSecondary },
  weeklyCard: { backgroundColor: colors.primaryLight, ...shadows.card },
  weeklyHeadline: { ...typography.h3, color: colors.textPrimary, marginBottom: 6 },
  weeklyMeta: { ...typography.caption, color: colors.textSecondary, marginBottom: spacing.md },
  themeRow: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginBottom: spacing.md },
  themeChip: { backgroundColor: colors.surface, paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border },
  themeChipLabel: { fontSize: 12, fontWeight: "600", color: colors.primary },
  suggestionRow: { flexDirection: "row", gap: 8, alignItems: "flex-start", padding: spacing.md, backgroundColor: colors.surface, borderRadius: radius.md, marginBottom: spacing.md },
  suggestionText: { ...typography.body, color: colors.textPrimary, flex: 1, lineHeight: 22 },
  weeklyBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: colors.primary,
    paddingVertical: 14,
    borderRadius: radius.pill,
  },
  weeklyBtnLabel: { color: "#fff", fontWeight: "700", fontSize: 15 },
});

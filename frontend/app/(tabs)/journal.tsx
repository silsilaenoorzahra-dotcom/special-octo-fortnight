import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

import { JournalEntry, MoodKey } from "@/src/api";
import { journalStore, useJournal } from "@/src/store";
import { colors, moodMeta, radius, spacing, typography } from "@/src/theme";
import { MoodChip } from "@/src/ui";

const FILTERS: ({ key: "all" | MoodKey; label: string })[] = [
  { key: "all", label: "All" },
  { key: "joyful", label: "Joyful" },
  { key: "content", label: "Content" },
  { key: "neutral", label: "Neutral" },
  { key: "anxious", label: "Anxious" },
  { key: "sad", label: "Sad" },
  { key: "angry", label: "Angry" },
];

export default function JournalScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { entries, loading, loaded } = useJournal();
  const [filter, setFilter] = useState<"all" | MoodKey>("all");
  const [refreshing, setRefreshing] = useState(false);

  useFocusEffect(
    useCallback(() => {
      if (!loaded) journalStore.refresh();
    }, [loaded]),
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await journalStore.refresh();
    setRefreshing(false);
  }, []);

  const filtered = filter === "all" ? entries : entries.filter((e) => e.analysis.mood === filter);

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <SafeAreaView edges={["top"]} style={{ backgroundColor: colors.background }}>
        <View style={styles.header}>
          <Text style={styles.title}>Journal</Text>
          <Text style={styles.subtitle}>
            {entries.length} {entries.length === 1 ? "reflection" : "reflections"} so far
          </Text>
        </View>

        <FlatList
          data={FILTERS}
          keyExtractor={(item) => item.key}
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRowContent}
          style={styles.filterRow}
          renderItem={({ item }) => {
            const active = filter === item.key;
            return (
              <Pressable
                testID={`filter-${item.key}`}
                onPress={() => setFilter(item.key)}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipLabel, active && styles.chipLabelActive]}>{item.label}</Text>
              </Pressable>
            );
          }}
        />
      </SafeAreaView>

      <FlatList
        testID="journal-list"
        data={filtered}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{
          paddingHorizontal: spacing.lg,
          paddingTop: spacing.sm,
          paddingBottom: insets.bottom + 100,
        }}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
        }
        renderItem={({ item }) => (
          <EntryCard entry={item} onPress={() => router.push(`/entry/${item.id}`)} />
        )}
        ListEmptyComponent={
          loading && !loaded ? (
            <View style={{ paddingTop: 40, alignItems: "center" }}>
              <ActivityIndicator color={colors.primary} />
            </View>
          ) : (
            <EmptyView
              filter={filter}
              onWrite={() => router.push("/composer")}
            />
          )
        }
      />
    </View>
  );
}

function EntryCard({ entry, onPress }: { entry: JournalEntry; onPress: () => void }) {
  const meta = moodMeta[entry.analysis.mood];
  const date = new Date(entry.created_at);
  const dateLabel = date.toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
  const time = date.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  return (
    <Pressable
      testID={`journal-card-${entry.id}`}
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        { borderLeftColor: meta.color },
        pressed && { backgroundColor: colors.primaryLight },
      ]}
    >
      <View style={styles.cardHead}>
        <View>
          <Text style={styles.cardDate}>{dateLabel}</Text>
          <Text style={styles.cardTime}>{time}</Text>
        </View>
        <MoodChip mood={entry.analysis.mood} size="sm" />
      </View>
      <Text style={styles.cardText} numberOfLines={4}>
        {entry.text}
      </Text>
      <View style={styles.cardFooter}>
        <Ionicons name="sparkles" size={12} color={colors.textMuted} />
        <Text style={styles.cardFooterText} numberOfLines={1}>
          {entry.analysis.insight}
        </Text>
      </View>
    </Pressable>
  );
}

function EmptyView({ filter, onWrite }: { filter: string; onWrite: () => void }) {
  return (
    <View style={styles.empty} testID="journal-empty">
      <Ionicons name="leaf-outline" size={42} color={colors.textMuted} />
      <Text style={styles.emptyTitle}>
        {filter === "all" ? "Nothing here yet" : "No entries match this mood"}
      </Text>
      <Text style={styles.emptyBody}>
        {filter === "all"
          ? "Your reflections will gather here as you write."
          : "Try another filter, or write something new today."}
      </Text>
      <Pressable testID="empty-write-btn" onPress={onWrite} style={styles.emptyBtn}>
        <Ionicons name="create-outline" size={16} color="#fff" />
        <Text style={styles.emptyBtnLabel}>Write an entry</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: spacing.lg, paddingTop: spacing.md, paddingBottom: spacing.sm },
  title: { ...typography.h1, color: colors.textPrimary },
  subtitle: { ...typography.caption, color: colors.textSecondary, marginTop: 4 },
  filterRow: { flexGrow: 0 },
  filterRowContent: { paddingHorizontal: spacing.lg, paddingVertical: spacing.md, gap: 8 },
  chip: {
    height: 36,
    paddingHorizontal: 16,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    flexShrink: 0,
  },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipLabel: { fontSize: 13, fontWeight: "600", color: colors.textSecondary },
  chipLabelActive: { color: "#fff" },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.md + 2,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderLeftWidth: 4,
  },
  cardHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", marginBottom: spacing.sm },
  cardDate: { ...typography.h3, color: colors.textPrimary },
  cardTime: { ...typography.caption, color: colors.textSecondary, marginTop: 2 },
  cardText: { ...typography.body, color: colors.textPrimary, marginBottom: spacing.sm },
  cardFooter: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  cardFooterText: { ...typography.caption, color: colors.textMuted, flex: 1, fontStyle: "italic" },
  empty: { alignItems: "center", paddingTop: 60, paddingHorizontal: spacing.xl },
  emptyTitle: { ...typography.h2, color: colors.textPrimary, marginTop: spacing.md },
  emptyBody: { ...typography.body, color: colors.textSecondary, textAlign: "center", marginTop: 8 },
  emptyBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: colors.primary,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: radius.pill,
    marginTop: spacing.lg,
  },
  emptyBtnLabel: { color: "#fff", fontWeight: "700" },
});

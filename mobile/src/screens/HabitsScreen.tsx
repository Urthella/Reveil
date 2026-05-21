import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import Card from '../components/Card';
import EmptyState from '../components/EmptyState';
import PrimaryButton from '../components/PrimaryButton';
import SectionHeader from '../components/SectionHeader';
import { habitsService, Habit } from '../services/api';
import { getLocale, t } from '../services/i18n';
import { colors, radius, spacing, typography } from '../theme';

export default function HabitsScreen({ navigation }: any) {
    const [habits, setHabits] = useState<Habit[]>([]);
    const [loading, setLoading] = useState(true);
    const [reordering, setReordering] = useState(false);
    const [reorderMode, setReorderMode] = useState(false);
    const [query, setQuery] = useState('');
    const [debouncedQuery, setDebouncedQuery] = useState('');
    const tr = getLocale() === 'tr';

    // Debounce keystrokes so we don't hammer the API while the user types.
    useEffect(() => {
        const handle = setTimeout(() => setDebouncedQuery(query), 250);
        return () => clearTimeout(handle);
    }, [query]);

    const load = useCallback(async (q?: string) => {
        try {
            const data = await habitsService.list({ includePaused: true, q });
            setHabits(data);
        } finally {
            setLoading(false);
        }
    }, []);

    useFocusEffect(
        useCallback(() => {
            setLoading(true);
            load(debouncedQuery);
        }, [load, debouncedQuery]),
    );

    useEffect(() => {
        load(debouncedQuery);
    }, [debouncedQuery, load]);

    const move = async (id: string, direction: 'up' | 'down') => {
        if (reordering) return;
        const idx = habits.findIndex((h) => h.id === id);
        if (idx < 0) return;
        const swap = direction === 'up' ? idx - 1 : idx + 1;
        if (swap < 0 || swap >= habits.length) return;

        const next = [...habits];
        [next[idx], next[swap]] = [next[swap], next[idx]];
        setHabits(next); // optimistic

        setReordering(true);
        try {
            await habitsService.reorder(next.map((h, i) => ({ id: h.id, sortIndex: i })));
        } catch {
            // Roll back on failure.
            setHabits(habits);
        } finally {
            setReordering(false);
        }
    };

    if (loading) {
        return (
            <View style={styles.center}>
                <ActivityIndicator color={colors.primary} />
            </View>
        );
    }

    const activeCount = habits.filter((h) => h.active !== false).length;

    return (
        <SafeAreaView style={styles.safe} edges={['bottom']}>
            <FlatList
                data={habits}
                keyExtractor={(h) => h.id}
                contentContainerStyle={{ padding: spacing.l, gap: spacing.s, paddingBottom: spacing.xxl }}
                ItemSeparatorComponent={() => <View style={{ height: spacing.s }} />}
                ListHeaderComponent={
                    <View style={{ gap: spacing.m }}>
                        {/* Search — rounded surface with leading glyph */}
                        <View style={styles.searchWrap}>
                            <Text style={styles.searchIcon}>🔍</Text>
                            <TextInput
                                style={styles.searchInput}
                                value={query}
                                onChangeText={setQuery}
                                placeholder={tr ? 'Alışkanlık ara…' : 'Search habits…'}
                                placeholderTextColor={colors.textMuted}
                                autoCorrect={false}
                                autoCapitalize="none"
                                accessibilityLabel="Search habits"
                                editable={!reorderMode}
                            />
                            {query ? (
                                <Pressable
                                    onPress={() => setQuery('')}
                                    accessibilityLabel="Clear search"
                                    accessibilityRole="button"
                                    hitSlop={8}
                                >
                                    <Text style={styles.searchClear}>✕</Text>
                                </Pressable>
                            ) : null}
                        </View>

                        {/* Action row */}
                        <View style={styles.actions}>
                            <PrimaryButton
                                title={tr ? 'Alışkanlık ekle' : 'Add habit'}
                                icon="＋"
                                tone="primary"
                                size="md"
                                onPress={() => navigation.navigate('CreateHabit')}
                                style={{ flex: 2 }}
                            />
                            <PrimaryButton
                                title={reorderMode ? (tr ? 'Tamam' : 'Done') : (tr ? 'Sırala' : 'Reorder')}
                                icon={reorderMode ? '✓' : '↕'}
                                tone={reorderMode ? 'success' : 'tonal'}
                                size="md"
                                onPress={() => setReorderMode((v) => !v)}
                                style={{ flex: 1 }}
                            />
                        </View>

                        <SectionHeader
                            overline={tr ? 'TAKİP' : 'TRACKING'}
                            title={tr ? `${activeCount} alışkanlık` : `${activeCount} ${activeCount === 1 ? 'habit' : 'habits'}`}
                        />
                    </View>
                }
                renderItem={({ item, index }) => {
                    const paused = item.active === false;
                    const isFirst = index === 0;
                    const isLast = index === habits.length - 1;
                    const accent = item.color || colors.primary;
                    return (
                        <Card
                            style={{
                                opacity: paused ? 0.65 : 1,
                                borderLeftWidth: 4,
                                borderLeftColor: accent,
                            }}
                        >
                            <View style={styles.headerRow}>
                                <View style={{ flex: 1 }}>
                                    <Text style={typography.bodyStrong}>
                                        {paused ? '⏸️ ' : ''}
                                        <HighlightedText text={item.title} query={query} />
                                    </Text>
                                    <Text style={typography.caption}>
                                        {item.frequency}
                                        {item.timeOfDay ? ` · ${item.timeOfDay}` : ''}
                                    </Text>
                                </View>
                                {reorderMode ? (
                                    <View style={styles.arrows}>
                                        <ArrowButton
                                            label="↑"
                                            disabled={isFirst || reordering}
                                            onPress={() => move(item.id, 'up')}
                                            accessibilityLabel="Move up"
                                        />
                                        <ArrowButton
                                            label="↓"
                                            disabled={isLast || reordering}
                                            onPress={() => move(item.id, 'down')}
                                            accessibilityLabel="Move down"
                                        />
                                    </View>
                                ) : null}
                            </View>
                            {item.description && !reorderMode ? (
                                <Text style={[typography.body, { marginTop: spacing.s }]}>{item.description}</Text>
                            ) : null}
                            {!reorderMode ? (
                                <PrimaryButton
                                    title={tr ? 'Aç' : 'Open'}
                                    tone="tonal"
                                    size="md"
                                    onPress={() =>
                                        navigation.navigate('HabitDetail', { habitId: item.id, title: item.title })
                                    }
                                    accessibilityLabel={`Open ${item.title}`}
                                    accessibilityHint={`Opens the detail screen for ${item.title} (${item.category})`}
                                    style={{ marginTop: spacing.m }}
                                />
                            ) : null}
                        </Card>
                    );
                }}
                ListEmptyComponent={
                    <EmptyState
                        icon="🌱"
                        title={t('empty.habitsTitle')}
                        body={t('empty.habitsBody')}
                        ctaLabel={t('dashboard.addHabit')}
                        onCtaPress={() => navigation.navigate('CreateHabit')}
                    />
                }
            />
        </SafeAreaView>
    );
}

/** Renders `text` with case-insensitive substring matches against `query`
 * wrapped in a colored span. Used in the habits list so the user can see
 * exactly which characters their search hit. */
function HighlightedText({ text, query }: { text: string; query: string }) {
    const q = query.trim();
    if (!q) return <Text>{text}</Text>;
    const lower = text.toLowerCase();
    const needle = q.toLowerCase();
    const parts: { chunk: string; hit: boolean }[] = [];
    let i = 0;
    while (i < text.length) {
        const idx = lower.indexOf(needle, i);
        if (idx < 0) { parts.push({ chunk: text.slice(i), hit: false }); break; }
        if (idx > i) parts.push({ chunk: text.slice(i, idx), hit: false });
        parts.push({ chunk: text.slice(idx, idx + needle.length), hit: true });
        i = idx + needle.length;
    }
    return (
        <Text>
            {parts.map((p, n) => (
                <Text key={n} style={p.hit ? { color: colors.primary, fontWeight: '700' } : undefined}>
                    {p.chunk}
                </Text>
            ))}
        </Text>
    );
}

function ArrowButton({
    label,
    disabled,
    onPress,
    accessibilityLabel,
}: {
    label: string;
    disabled: boolean;
    onPress: () => void;
    accessibilityLabel: string;
}) {
    return (
        <Pressable
            onPress={onPress}
            disabled={disabled}
            accessibilityRole="button"
            accessibilityLabel={accessibilityLabel}
            accessibilityState={{ disabled }}
            style={[styles.arrow, disabled ? styles.arrowDisabled : null]}
        >
            <Text style={[typography.bodyStrong, disabled ? { color: colors.textMuted } : null]}>{label}</Text>
        </Pressable>
    );
}

const styles = StyleSheet.create({
    safe: { flex: 1, backgroundColor: colors.background },
    center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background },
    headerRow: { flexDirection: 'row', alignItems: 'center' },
    arrows: { flexDirection: 'row', gap: spacing.xs, marginLeft: spacing.s },
    arrow: {
        width: 44,
        height: 44,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: radius.m,
        backgroundColor: colors.surfaceAlt,
        borderWidth: 1,
        borderColor: colors.border,
    },
    arrowDisabled: { opacity: 0.4 },

    actions: { flexDirection: 'row', gap: spacing.s },

    searchWrap: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.s,
        backgroundColor: colors.surface,
        borderRadius: radius.m,
        borderWidth: 1,
        borderColor: colors.border,
        paddingHorizontal: spacing.m,
    },
    searchIcon: { fontSize: 16, opacity: 0.7 },
    searchInput: {
        flex: 1,
        color: colors.text,
        paddingVertical: spacing.m,
        fontSize: 16,
    },
    searchClear: {
        fontSize: 14,
        color: colors.textMuted,
        paddingHorizontal: spacing.xs,
    },
});

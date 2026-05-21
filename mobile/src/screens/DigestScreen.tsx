import React, { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import Card from '../components/Card';
import ProgressBar from '../components/ProgressBar';
import PrimaryButton from '../components/PrimaryButton';
import SectionHeader from '../components/SectionHeader';
import StatTile from '../components/StatTile';
import { digestService, WeeklyDigest, HabitCategory } from '../services/api';
import { getLocale } from '../services/i18n';
import { colors, spacing, typography } from '../theme';

const ICON: Record<HabitCategory, string> = {
    health: '💪',
    productivity: '🎯',
    mindfulness: '🧘',
    social: '🫂',
    recovery: '🌱',
    general: '⭐',
};

export default function DigestScreen({ navigation }: any) {
    const [digest, setDigest] = useState<WeeklyDigest | null>(null);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const load = useCallback(async () => {
        try {
            setError(null);
            const data = await digestService.weekly(getLocale());
            setDigest(data);
        } catch (err: any) {
            setError(err?.response?.data?.message ?? err?.message ?? 'Failed.');
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, []);

    useFocusEffect(
        useCallback(() => {
            setLoading(true);
            load();
        }, [load]),
    );

    if (loading) {
        return (
            <View style={styles.center}>
                <ActivityIndicator color={colors.primary} />
            </View>
        );
    }

    const tr = getLocale() === 'tr';
    const consistency = digest?.overall.consistencyScore ?? 0;
    const done = digest?.overall.completedDays ?? 0;
    const totalD = digest?.overall.totalDays ?? 7;
    const streak = digest?.overall.currentStreak ?? 0;

    return (
        <SafeAreaView style={styles.safe} edges={['bottom']}>
            <FlatList
                data={digest?.perHabit ?? []}
                keyExtractor={(h) => h.habitId}
                contentContainerStyle={styles.content}
                refreshControl={
                    <RefreshControl
                        refreshing={refreshing}
                        onRefresh={() => {
                            setRefreshing(true);
                            load();
                        }}
                        tintColor={colors.primary}
                    />
                }
                ListHeaderComponent={
                    <View style={{ gap: spacing.m }}>
                        {error ? <Text style={styles.error}>{error}</Text> : null}

                        <Card tone="accent" elevation="md">
                            <Text style={typography.overline}>
                                {tr ? 'HAFTA SONU' : 'WEEK ENDING'} · {digest?.weekEndDate}
                            </Text>
                            <Text style={styles.bigNumber}>{consistency}%</Text>
                            <ProgressBar value={consistency} />
                            <Text style={[typography.body, { marginTop: spacing.m, color: colors.text }]}>
                                {digest?.summary}
                            </Text>

                            <View style={styles.statRow}>
                                <StatTile
                                    icon="✓"
                                    tone="success"
                                    label={tr ? 'Gün' : 'Days'}
                                    value={`${done}/${totalD}`}
                                />
                                <StatTile
                                    icon="🔥"
                                    tone="primary"
                                    label={tr ? 'Seri' : 'Streak'}
                                    value={`${streak}d`}
                                />
                            </View>
                        </Card>

                        {digest?.topHabit ? (
                            <Card tone="success">
                                <Text style={typography.overline}>{tr ? 'EN GÜÇLÜ' : 'STRONGEST'}</Text>
                                <Text style={[typography.bodyStrong, { marginTop: spacing.xxs }]}>
                                    🏆 {digest.topHabit.title}
                                </Text>
                                <Text style={[typography.caption, { color: colors.secondary }]}>
                                    {digest.topHabit.consistencyScore}% {tr ? 'tutarlılık' : 'consistency'}
                                </Text>
                            </Card>
                        ) : null}

                        {digest?.needsAttention ? (
                            <Card tone="warning">
                                <Text style={typography.overline}>
                                    {tr ? 'DİKKAT' : 'NEEDS ATTENTION'}
                                </Text>
                                <Text style={[typography.bodyStrong, { marginTop: spacing.xxs }]}>
                                    ⚠ {digest.needsAttention.title}
                                </Text>
                                <Text style={[typography.caption, { color: colors.warning }]}>
                                    {digest.needsAttention.consistencyScore}% {tr ? 'tutarlılık' : 'consistency'}
                                </Text>
                            </Card>
                        ) : null}

                        <SectionHeader
                            overline={tr ? 'AYRINTI' : 'BREAKDOWN'}
                            title={tr ? 'Alışkanlık başına' : 'Per habit'}
                        />
                    </View>
                }
                ItemSeparatorComponent={() => <View style={{ height: spacing.s }} />}
                renderItem={({ item }) => (
                    <Card>
                        <View style={styles.habitHeader}>
                            <Text style={typography.bodyStrong} numberOfLines={1}>
                                {ICON[item.category] ?? '⭐'}  {item.title}
                            </Text>
                            <Text style={typography.caption}>{item.completedDays}/7 · {item.currentStreak}d</Text>
                        </View>
                        <View style={{ marginTop: spacing.s }}>
                            <ProgressBar value={item.consistencyScore} />
                        </View>
                        <Text style={[typography.label, { marginTop: spacing.xs, color: colors.primary }]}>
                            {item.consistencyScore}%
                        </Text>
                    </Card>
                )}
                ListEmptyComponent={
                    <Text style={[typography.body, { textAlign: 'center', color: colors.textMuted }]}>
                        {tr ? 'Bu hafta için habit yok.' : 'No habits this week.'}
                    </Text>
                }
                ListFooterComponent={
                    <PrimaryButton
                        title={tr ? 'AI geri bildirimi al' : 'Get AI feedback'}
                        icon="🤖"
                        tone="tonal"
                        size="lg"
                        onPress={() => navigation.navigate('Feedback', {})}
                        style={{ marginTop: spacing.xl }}
                    />
                }
            />
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    safe: { flex: 1, backgroundColor: colors.background },
    center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background },
    content: { padding: spacing.l, gap: spacing.s, paddingBottom: spacing.xxl },

    bigNumber: {
        ...typography.display,
        marginVertical: spacing.s,
    },
    statRow: {
        flexDirection: 'row',
        gap: spacing.s,
        marginTop: spacing.m,
    },
    habitHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.s },
    error: { ...typography.caption, color: colors.error },
});

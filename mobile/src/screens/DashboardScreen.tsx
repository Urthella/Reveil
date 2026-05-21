import React, { useCallback, useState } from 'react';
import { FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import Card from '../components/Card';
import ProgressBar from '../components/ProgressBar';
import PrimaryButton from '../components/PrimaryButton';
import SectionHeader from '../components/SectionHeader';
import WeeklyChart from '../components/WeeklyChart';
import BadgeStrip from '../components/BadgeStrip';
import ProgressRing from '../components/ProgressRing';
import Sparkline from '../components/Sparkline';
import BadgeUnlockToast from '../components/BadgeUnlockToast';
import LevelUpToast from '../components/LevelUpToast';
import StreakMilestoneToast, { StreakMilestone } from '../components/StreakMilestoneToast';
import { Skeleton, SkeletonCard } from '../components/Skeleton';
import AppTour from '../components/AppTour';
import GlossaryTerm from '../components/GlossaryTerm';
import PanicButton from '../components/PanicButton';
import MotivationCard from '../components/MotivationCard';
import { hapticSuccess } from '../services/haptics';
import CategoryBreakdown from '../components/CategoryBreakdown';
import WeeklyInsightCard from '../components/WeeklyInsightCard';
import MoodInsight, { computeMoodStats } from '../components/MoodInsight';
import { prefs } from '../services/preferences';
import { Badge, HabitLog, trackingService } from '../services/api';
import { dashboardService, habitsService, DashboardResponse, HabitCategory } from '../services/api';
import { getLocale, t } from '../services/i18n';
import { colors, gradients, radius, spacing, typography } from '../theme';

const CATEGORY_ICON: Record<HabitCategory, string> = {
    health: '💪',
    productivity: '🎯',
    mindfulness: '🧘',
    social: '🫂',
    recovery: '🌱',
    general: '⭐',
};

/** "Good morning / afternoon / evening" computed from the device clock.
 * Bilingual EN/TR. Kept in-file to avoid leaking a one-off into i18n. */
function greeting(): string {
    const tr = getLocale() === 'tr';
    const h = new Date().getHours();
    if (h < 5)  return tr ? 'İyi geceler' : 'Good night';
    if (h < 12) return tr ? 'Günaydın'    : 'Good morning';
    if (h < 18) return tr ? 'İyi günler'  : 'Good afternoon';
    return        tr ? 'İyi akşamlar' : 'Good evening';
}

export default function DashboardScreen({ navigation }: any) {
    const [data, setData] = useState<DashboardResponse | null>(null);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [unlockedBadge, setUnlockedBadge] = useState<Badge | null>(null);
    const [levelUp, setLevelUp] = useState<number | null>(null);
    const [milestone, setMilestone] = useState<StreakMilestone | null>(null);
    const [tourVisible, setTourVisible] = useState(false);
    const [moodLogs, setMoodLogs] = useState<HabitLog[]>([]);

    const load = useCallback(async () => {
        try {
            setError(null);
            const res = await dashboardService.get();
            setData(res);

            // Detect newly earned badges and queue a celebration for the first one.
            const earned = (res.badges ?? []).filter((b) => b.earned);
            if (earned.length) {
                const seen = new Set(await prefs.getSeenBadges());
                const fresh = earned.find((b) => !seen.has(b.id));
                if (fresh) {
                    setUnlockedBadge(fresh);
                    await prefs.setSeenBadges([...seen, ...earned.map((b) => b.id)]);
                }
            }

            // Detect level-up since the last time we showed the dashboard.
            const newLevel = res.progress?.level ?? 1;
            const seenLevel = await prefs.getSeenLevel();
            if (newLevel > seenLevel) {
                setLevelUp(newLevel);
                hapticSuccess();
            }
            if (newLevel !== seenLevel) await prefs.setSeenLevel(newLevel);

            // Detect streak milestone crossings (7 / 14 / 30 days). The "seen"
            // map is keyed by habitId so each habit fires once per milestone.
            const seenMap = await prefs.getSeenStreakMilestones();
            let mapDirty = false;
            let queued: StreakMilestone | null = null;
            for (const h of res.habits ?? []) {
                const streak = h.currentStreak ?? 0;
                const already = seenMap[h.id] ?? [];
                for (const days of [7, 14, 30] as const) {
                    if (streak >= days && !already.includes(days)) {
                        if (!queued) {
                            queued = {
                                habitTitle: h.title,
                                days,
                                isRecovery: (h.category as string) === 'recovery',
                            };
                        }
                        seenMap[h.id] = [...already, days];
                        mapDirty = true;
                    }
                }
            }
            if (queued && !milestone && !levelUp && !unlockedBadge) {
                setMilestone(queued);
                hapticSuccess();
            }
            if (mapDirty) await prefs.setSeenStreakMilestones(seenMap);

            // Aggregate mood-tagged logs across all habits so the Mood Insight
            // can compute a portfolio-wide mood × completion correlation. Each
            // /tracking/history call is cheap (~20-50ms locally) and runs in
            // parallel; the insight only renders when sample size >= 3 anyway.
            try {
                const histories = await Promise.all(
                    (res.habits ?? []).map((h) => trackingService.history(h.id).catch(() => [] as HabitLog[])),
                );
                setMoodLogs(histories.flat());
            } catch { /* leave existing moodLogs */ }
        } catch (err: any) {
            // 429 is already surfaced via the global axios interceptor toast.
            // Don't double up with a scary inline banner — keep the dashboard
            // calm and let the next refocus retry naturally.
            const status = err?.response?.status;
            if (status === 429) {
                setError(null);
            } else {
                setError(err?.message ?? 'Failed to load dashboard.');
            }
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

    // Show the 3-step app tour once, on the first Dashboard mount per device.
    React.useEffect(() => {
        prefs.hasCompletedTour().then((seen) => {
            if (!seen) setTourVisible(true);
        });
    }, []);

    if (loading) {
        return (
            <SafeAreaView style={styles.safe} edges={['bottom']}>
                <ScrollView contentContainerStyle={styles.skeletonContent}>
                    <View style={styles.skeletonHero}>
                        <Skeleton width={120} circle />
                        <View style={{ flex: 1, gap: spacing.s }}>
                            <Skeleton width="70%" height={20} />
                            <Skeleton width="50%" height={14} />
                            <Skeleton width="100%" height={10} />
                        </View>
                    </View>
                    <SkeletonCard lines={2} />
                    <SkeletonCard lines={2} />
                    <SkeletonCard lines={2} />
                </ScrollView>
            </SafeAreaView>
        );
    }

    const consistency = data?.consistencyScore ?? 0;
    const streak = data?.currentStreak ?? 0;
    const done = data?.completedToday ?? 0;
    const total = data?.totalHabits ?? 0;
    const hasRecovery = !!data?.habits?.some((h) => h.category === 'recovery');
    const tr = getLocale() === 'tr';

    return (
        <SafeAreaView style={styles.safe} edges={['bottom']}>
            <AppTour visible={tourVisible} onComplete={() => setTourVisible(false)} />
            {milestone ? (
                <StreakMilestoneToast milestone={milestone} onDismiss={() => setMilestone(null)} />
            ) : levelUp != null ? (
                <LevelUpToast level={levelUp} onDismiss={() => setLevelUp(null)} />
            ) : unlockedBadge ? (
                <BadgeUnlockToast badge={unlockedBadge} onDismiss={() => setUnlockedBadge(null)} />
            ) : null}
            <FlatList
                data={data?.habits ?? []}
                keyExtractor={(h) => h.id}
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
                        {hasRecovery ? (
                            <PanicButton onBreathing={() => navigation.navigate('Breathing')} />
                        ) : null}

                        {/* Hero — sunrise gradient with greeting, headline metric, three-stat glass row.
                            White text on the violet gradient is intentional — this is the
                            brand-defining visual element. StatTiles get a glass treatment
                            (semi-transparent white) so they stay legible on the gradient. */}
                        <View style={styles.hero}>
                            <LinearGradient
                                colors={gradients.sunrise as unknown as readonly [string, string, string]}
                                start={{ x: 0, y: 0 }}
                                end={{ x: 1, y: 1 }}
                                style={StyleSheet.absoluteFill}
                            />
                            <Text style={styles.greeting}>{greeting()}</Text>
                            <View style={styles.heroLabelRow}>
                                <Text style={styles.heroOverline}>{t('dashboard.consistency')}</Text>
                                <GlossaryTerm term="consistency" />
                            </View>
                            <Text style={styles.bigNumber}>{consistency}%</Text>

                            <View style={styles.heroProgressTrack}>
                                <View style={[styles.heroProgressFill, { width: `${Math.max(0, Math.min(100, consistency))}%` }]} />
                            </View>

                            <View style={styles.heroStatRow}>
                                <GlassTile icon="🔥" label={t('dashboard.streak')} value={`${streak}d`} hint={tr ? 'sürekli' : 'in a row'} />
                                <GlassTile icon="✓"  label={t('dashboard.today')}  value={`${done}/${total}`} hint={done === total && total > 0 ? (tr ? 'tamamlandı' : 'all done') : (tr ? 'devam' : 'in flight')} />
                                <GlassTile icon="📅" label={tr ? 'Alışkanlık' : 'Habits'} value={String(total)} hint={tr ? 'takipte' : 'tracking'} />
                            </View>

                            {data?.progress ? (
                                <View style={styles.heroXpWrap}>
                                    <View style={styles.heroXpHeader}>
                                        <Text style={styles.heroXpLevel}>
                                            {tr ? 'Seviye' : 'Level'} {data.progress.level}
                                        </Text>
                                        <Text style={styles.heroXpMeta}>
                                            {data.progress.xpInLevel} / {data.progress.xpToNextLevel} XP
                                        </Text>
                                    </View>
                                    <View style={styles.heroProgressTrack}>
                                        <View style={[
                                            styles.heroProgressFill,
                                            { width: `${Math.round((data.progress.xpInLevel / Math.max(1, data.progress.xpToNextLevel)) * 100)}%` },
                                        ]} />
                                    </View>
                                </View>
                            ) : null}
                        </View>

                        {data?.weeklySummary?.length ? (
                            <View>
                                <SectionHeader overline={tr ? 'BU HAFTA' : 'THIS WEEK'} title={t('dashboard.weeklyTitle')} />
                                <Card style={{ marginTop: spacing.s }}>
                                    <WeeklyChart data={data.weeklySummary} />
                                </Card>
                            </View>
                        ) : null}

                        {data?.badges?.length ? (
                            <View>
                                <SectionHeader overline={tr ? 'BAŞARILAR' : 'ACHIEVEMENTS'} title={t('dashboard.badges')} />
                                <Card style={{ marginTop: spacing.s }}>
                                    <BadgeStrip badges={data.badges} />
                                </Card>
                            </View>
                        ) : null}

                        {data?.categoryBreakdown?.length ? (
                            <View>
                                <SectionHeader overline={tr ? 'DAĞILIM' : 'BREAKDOWN'} title={tr ? 'Kategori dağılımı' : 'By category'} />
                                <Card style={{ marginTop: spacing.s }}>
                                    <CategoryBreakdown data={data.categoryBreakdown} />
                                </Card>
                            </View>
                        ) : null}

                        <WeeklyInsightCard onSeeAll={() => navigation.navigate('Feedback', {})} />

                        {computeMoodStats(moodLogs).sampleSize >= 3 ? (
                            <Card>
                                <MoodInsight logs={moodLogs} />
                            </Card>
                        ) : null}

                        <MotivationCard recoveryFocus={hasRecovery} />

                        {/* Primary action row — addHabit is the loud one, AI coach is tonal */}
                        <View style={styles.actions}>
                            <PrimaryButton
                                title={t('dashboard.addHabit')}
                                tone="primary"
                                size="lg"
                                icon="＋"
                                onPress={() => navigation.navigate('CreateHabit')}
                                style={{ flex: 1 }}
                            />
                            <PrimaryButton
                                title={t('dashboard.aiFeedback')}
                                tone="tonal"
                                size="lg"
                                onPress={() => navigation.navigate('Feedback', {})}
                                style={{ flex: 1 }}
                            />
                        </View>
                        <View style={styles.actions}>
                            <PrimaryButton
                                title={t('dashboard.reminders')}
                                tone="ghost"
                                size="md"
                                onPress={() => navigation.navigate('Reminders')}
                                style={{ flex: 2 }}
                            />
                            <PrimaryButton
                                title={tr ? 'Özet' : 'Digest'}
                                tone="ghost"
                                size="md"
                                icon="📅"
                                accessibilityLabel="Weekly digest"
                                onPress={() => navigation.navigate('Digest')}
                                style={{ flex: 1 }}
                            />
                        </View>

                        <SectionHeader overline={tr ? 'TAKİP' : 'TRACKING'} title={t('dashboard.yourHabits')} />
                    </View>
                }
                ItemSeparatorComponent={() => <View style={{ height: spacing.s }} />}
                renderItem={({ item }) => {
                    const target = item.weeklyTarget ?? 7;
                    const expected = Math.max(1, (30 * target) / 7);
                    const ratio = Math.min(1, (item.completedDays ?? 0) / expected);
                    const isRecovery = (item.category as string) === 'recovery';
                    return (
                        <Card tone={isRecovery ? 'success' : 'default'}>
                            <View style={[styles.habitHeader, { gap: spacing.m }]}>
                                <ProgressRing
                                    progress={ratio}
                                    size={48}
                                    label={`${item.currentStreak}d`}
                                    accessibilityLabel={`Weekly progress ${Math.round(ratio * 100)}% — ${item.currentStreak} day streak`}
                                />
                                <View style={{ flex: 1 }}>
                                    <Text style={typography.bodyStrong} numberOfLines={1}>
                                        {(CATEGORY_ICON as Record<string, string>)[item.category ?? 'general'] ?? '⭐'}  {item.title}
                                    </Text>
                                    <Text style={typography.caption}>
                                        {item.frequency}
                                        {target !== 7 ? ` · ${target}×/wk` : ''}
                                    </Text>
                                </View>
                                {item.completedToday ? (
                                    <View style={styles.todayChip}>
                                        <Text style={styles.todayChipText}>✓ {tr ? 'bugün' : 'today'}</Text>
                                    </View>
                                ) : null}
                            </View>
                            <Text style={[typography.caption, { marginTop: spacing.s }]}>
                                {item.completedDays}/30 {tr ? 'gün' : 'days'} · {item.consistencyScore}% · {tr ? 'seri' : 'streak'} {item.currentStreak}d
                            </Text>
                            <View style={{ marginTop: spacing.xs }}>
                                <ProgressBar value={item.consistencyScore} />
                            </View>
                            {item.last7?.length ? <Sparkline days={item.last7} /> : null}
                            <PrimaryButton
                                title={item.completedToday ? t('habit.doneToday') : t('common.open')}
                                tone={item.completedToday ? 'success' : 'tonal'}
                                size="md"
                                onPress={() =>
                                    navigation.navigate('HabitDetail', {
                                        habitId: item.id,
                                        title: item.title,
                                    })
                                }
                                style={{ marginTop: spacing.m }}
                            />
                        </Card>
                    );
                }}
                ListEmptyComponent={<StarterPack onCreated={load} navigation={navigation} />}
            />
        </SafeAreaView>
    );
}

interface StarterTemplate {
    icon: string;
    titleKey: { en: string; tr: string };
    frequency: 'daily' | 'weekly';
    timeOfDay: 'morning' | 'afternoon' | 'evening' | 'anytime';
    category: HabitCategory;
}

const STARTER_TEMPLATES: StarterTemplate[] = [
    { icon: '📖', titleKey: { en: 'Read 10 pages', tr: '10 sayfa oku' }, frequency: 'daily', timeOfDay: 'evening', category: 'productivity' },
    { icon: '💧', titleKey: { en: 'Drink water', tr: 'Su iç' }, frequency: 'daily', timeOfDay: 'anytime', category: 'health' },
    { icon: '🧘', titleKey: { en: '5 min breathing', tr: '5 dk nefes' }, frequency: 'daily', timeOfDay: 'morning', category: 'mindfulness' },
];

function StarterPack({ onCreated, navigation }: { onCreated: () => void; navigation: any }) {
    const [creating, setCreating] = useState<string | null>(null);
    const tr = getLocale() === 'tr';
    const create = async (tpl: StarterTemplate) => {
        const title = tr ? tpl.titleKey.tr : tpl.titleKey.en;
        if (creating) return;
        setCreating(title);
        try {
            await habitsService.create({
                title,
                frequency: tpl.frequency,
                timeOfDay: tpl.timeOfDay,
                category: tpl.category,
            });
            onCreated();
        } finally {
            setCreating(null);
        }
    };
    return (
        <Card tone="accent">
            <Text style={typography.h3}>{t('dashboard.empty')}</Text>
            <Text style={[typography.body, { marginTop: spacing.xs, marginBottom: spacing.m }]}>
                {tr ? 'Saniyede başla — birini seç:' : 'Start in a tap — pick one:'}
            </Text>
            <View style={{ gap: spacing.s }}>
                {STARTER_TEMPLATES.map((tpl) => {
                    const title = tr ? tpl.titleKey.tr : tpl.titleKey.en;
                    const isCreating = creating === title;
                    return (
                        <Pressable
                            key={title}
                            onPress={() => create(tpl)}
                            disabled={!!creating}
                            accessibilityRole="button"
                            accessibilityLabel={`${tr ? 'Ekle' : 'Add'}: ${title}`}
                            style={({ pressed }) => [
                                styles.starterRow,
                                isCreating ? { opacity: 0.5 } : null,
                                pressed && !isCreating ? { backgroundColor: colors.primarySoft } : null,
                            ]}
                        >
                            <Text style={styles.starterIcon}>{tpl.icon}</Text>
                            <Text style={[typography.bodyStrong, { flex: 1 }]}>{title}</Text>
                            <Text style={[typography.label, { color: colors.primary }]}>
                                {isCreating ? '…' : tr ? 'Ekle' : 'Add'}
                            </Text>
                        </Pressable>
                    );
                })}
            </View>
            <PrimaryButton
                title={t('dashboard.emptyCta')}
                tone="primary"
                size="lg"
                onPress={() => navigation.navigate('CreateHabit')}
                style={{ marginTop: spacing.m }}
            />
        </Card>
    );
}

/** Compact glass-style tile used inside the gradient hero. Translucent
 * white background + soft border keeps the violet gradient visible
 * underneath while still framing the metric. */
function GlassTile({ icon, label, value, hint }: { icon: string; label: string; value: string; hint?: string }) {
    return (
        <View style={styles.glassTile}>
            <View style={styles.glassTileHeader}>
                <Text style={styles.glassTileIcon}>{icon}</Text>
                <Text style={styles.glassTileLabel} numberOfLines={1}>{label}</Text>
            </View>
            <Text style={styles.glassTileValue} numberOfLines={1}>{value}</Text>
            {hint ? <Text style={styles.glassTileHint} numberOfLines={1}>{hint}</Text> : null}
        </View>
    );
}

const styles = StyleSheet.create({
    safe: { flex: 1, backgroundColor: colors.background },
    content: { padding: spacing.l, gap: spacing.m, paddingBottom: spacing.xxl },
    skeletonContent: { padding: spacing.l, gap: spacing.m },
    skeletonHero: { flexDirection: 'row', gap: spacing.m, alignItems: 'center' },

    // Gradient hero
    hero: {
        borderRadius: radius.xl,
        padding: spacing.l,
        overflow: 'hidden',
        // Soft shadow for the lifted-card feel (iOS) — Android uses elevation.
        shadowColor: '#000',
        shadowOpacity: 0.15,
        shadowRadius: 16,
        shadowOffset: { width: 0, height: 6 },
        elevation: 4,
    },
    greeting: {
        ...typography.label,
        color: 'rgba(255,255,255,0.75)',
    },
    heroLabelRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.xs,
        marginTop: spacing.m,
    },
    heroOverline: {
        ...typography.overline,
        color: 'rgba(255,255,255,0.85)',
    },
    bigNumber: {
        ...typography.display,
        color: '#FFFFFF',
        marginTop: spacing.xxs,
    },
    heroProgressTrack: {
        height: 8,
        borderRadius: radius.pill,
        backgroundColor: 'rgba(255,255,255,0.22)',
        overflow: 'hidden',
        marginTop: spacing.s,
    },
    heroProgressFill: {
        height: '100%',
        backgroundColor: '#FFFFFF',
    },
    heroStatRow: {
        flexDirection: 'row',
        gap: spacing.s,
        marginTop: spacing.l,
    },
    heroXpWrap: {
        marginTop: spacing.l,
        paddingTop: spacing.m,
        borderTopWidth: StyleSheet.hairlineWidth,
        borderTopColor: 'rgba(255,255,255,0.25)',
    },
    heroXpHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'baseline',
        marginBottom: spacing.xs,
    },
    heroXpLevel: {
        ...typography.bodyStrong,
        color: '#FFFFFF',
    },
    heroXpMeta: {
        ...typography.caption,
        color: 'rgba(255,255,255,0.7)',
    },

    // Glass tile (used inside hero). Dark-tint over the violet gradient
    // pushes white text contrast to 7.4 AAA on the lightest gradient stop —
    // the white-on-white-tint version we had before was 2.52 (WCAG fail).
    glassTile: {
        flex: 1,
        backgroundColor: 'rgba(11,11,18,0.45)',
        borderRadius: radius.m,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.20)',
        padding: spacing.s,
        gap: spacing.xxs,
        minWidth: 0,
    },
    glassTileHeader: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    glassTileIcon:  { fontSize: 14, color: '#FFFFFF' },
    glassTileLabel: { ...typography.caption, color: 'rgba(255,255,255,0.85)' },
    glassTileValue: { ...typography.h3, color: '#FFFFFF', marginTop: spacing.xxs },
    glassTileHint:  { ...typography.micro, color: 'rgba(255,255,255,0.78)' },

    actions: { flexDirection: 'row', gap: spacing.s },

    habitHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    todayChip: {
        backgroundColor: colors.successSoft,
        paddingHorizontal: spacing.s,
        paddingVertical: spacing.xxs,
        borderRadius: radius.pill,
    },
    todayChipText: {
        ...typography.micro,
        color: colors.secondary,
        fontWeight: '700',
    },

    error: { ...typography.caption, color: colors.error },
    starterRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.m,
        padding: spacing.m,
        backgroundColor: colors.surfaceAlt,
        borderRadius: radius.m,
    },
    starterIcon: { fontSize: 24 },
});

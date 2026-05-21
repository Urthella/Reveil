import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Card from '../components/Card';
import Chip from '../components/Chip';
import EmptyState from '../components/EmptyState';
import PrimaryButton from '../components/PrimaryButton';
import SectionHeader from '../components/SectionHeader';
import { feedbackService, FeedbackLog } from '../services/api';
import { getLocale, t } from '../services/i18n';
import { showToast } from '../services/toast';
import { hapticTap } from '../services/haptics';
import { colors, radius, spacing, typography } from '../theme';

type Tone = 'gentle' | 'firm' | 'playful' | 'coach';
const TONES: Tone[] = ['coach', 'gentle', 'firm', 'playful'];
const TONE_LABEL_EN: Record<Tone, string> = {
    coach: 'Coach',
    gentle: 'Gentle',
    firm: 'Firm',
    playful: 'Playful',
};
const TONE_LABEL_TR: Record<Tone, string> = {
    coach: 'Koç',
    gentle: 'Yumuşak',
    firm: 'Net',
    playful: 'Eğlenceli',
};
const TONE_ICON: Record<Tone, string> = {
    coach: '🎯',
    gentle: '🌸',
    firm: '⚡',
    playful: '🎈',
};

export default function FeedbackScreen({ route }: any) {
    const habitId: string | undefined = route?.params?.habitId;
    const [history, setHistory] = useState<FeedbackLog[]>([]);
    const [loading, setLoading] = useState(true);
    const [generating, setGenerating] = useState(false);
    const [refreshing, setRefreshing] = useState(false);
    const [tone, setTone] = useState<Tone>('coach');
    const tr = getLocale() === 'tr';

    // Pull saved tone preference from onboarding quiz (or earlier session).
    useEffect(() => {
        // Lazy import to avoid a hard dep cycle.
        const { prefs } = require('../services/preferences');
        prefs.getPreferredTone().then((t: Tone | null) => {
            if (t === 'gentle' || t === 'firm' || t === 'playful' || t === 'coach') setTone(t);
        });
    }, []);

    const refresh = async () => {
        try {
            const data = await feedbackService.history();
            setHistory(data);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        refresh();
    }, []);

    const generate = async () => {
        setGenerating(true);
        try {
            const newItem = await feedbackService.generate(habitId, getLocale(), tone);
            setHistory((prev) => [newItem, ...prev]);
        } catch (err: any) {
            Alert.alert('Error', err?.response?.data?.message ?? 'Failed to generate feedback.');
        } finally {
            setGenerating(false);
        }
    };

    const copyText = async (text: string) => {
        hapticTap();
        // Lazy-import so test / web environments don't choke if the native
        // module isn't linked. Falls back to a clipboard-less toast.
        let Clipboard: any = null;
        try { Clipboard = require('expo-clipboard'); } catch { /* not available */ }
        try {
            if (Clipboard?.setStringAsync) {
                await Clipboard.setStringAsync(text);
                showToast(tr ? '📋 Kopyalandı' : '📋 Copied', 'success');
            } else {
                showToast(tr ? 'Kopyalama bu platformda yok' : 'Clipboard not available here', 'info');
            }
        } catch {
            showToast(tr ? 'Kopyalanamadı' : 'Could not copy', 'warning');
        }
    };

    const speak = (text: string) => {
        hapticTap();
        // Lazy-import expo-speech so the bundle stays clean on platforms
        // where the native module isn't linked (web/jest). Pick a locale
        // hint so the OS TTS engine selects a TR or EN voice.
        let Speech: any = null;
        try { Speech = require('expo-speech'); } catch { /* not available */ }
        if (!Speech?.speak) {
            showToast(tr ? 'Bu cihazda sesli okuma yok' : 'Speech not available here', 'info');
            return;
        }
        try { Speech.stop?.(); } catch { /* no active utterance */ }
        Speech.speak(text, {
            language: tr ? 'tr-TR' : 'en-US',
            pitch: 1.0,
            rate: 1.0,
        });
    };

    const rate = async (id: string, current: -1 | 0 | 1, value: -1 | 1) => {
        // Toggle off if tapping the same rating again.
        const next: -1 | 0 | 1 = current === value ? 0 : value;
        // Optimistic update
        setHistory((prev) => prev.map((f) => (f.id === id ? { ...f, rating: next } : f)));
        try {
            await feedbackService.rate(id, next);
        } catch {
            setHistory((prev) => prev.map((f) => (f.id === id ? { ...f, rating: current } : f)));
        }
    };

    if (loading) {
        return (
            <View style={styles.center}>
                <ActivityIndicator color={colors.primary} />
            </View>
        );
    }

    const toneLabels = tr ? TONE_LABEL_TR : TONE_LABEL_EN;

    return (
        <SafeAreaView style={styles.safe} edges={['bottom']}>
            <FlatList
                data={history}
                keyExtractor={(f) => f.id}
                contentContainerStyle={styles.content}
                ItemSeparatorComponent={() => <View style={{ height: spacing.s }} />}
                refreshControl={
                    <RefreshControl
                        refreshing={refreshing}
                        tintColor={colors.primary}
                        onRefresh={async () => {
                            setRefreshing(true);
                            try { await refresh(); } finally { setRefreshing(false); }
                        }}
                    />
                }
                ListHeaderComponent={
                    <View style={{ gap: spacing.m }}>
                        <Card tone="accent">
                            <Text style={typography.overline}>{tr ? 'KIŞISEL KOÇ' : 'PERSONAL COACH'}</Text>
                            <Text style={[typography.h2, { marginTop: spacing.xxs }]}>
                                {tr ? 'Yeni öneri al' : 'Fresh suggestion'}
                            </Text>
                            <Text style={[typography.body, { marginTop: spacing.xs }]}>
                                {t('feedback.tapHint')}
                            </Text>

                            <Text style={[typography.label, { marginTop: spacing.m, marginBottom: spacing.xs }]}>
                                {tr ? 'Ton' : 'Tone'}
                            </Text>
                            <View style={styles.chipRow}>
                                {TONES.map((tn) => (
                                    <Chip
                                        key={tn}
                                        label={toneLabels[tn]}
                                        icon={TONE_ICON[tn]}
                                        selected={tone === tn}
                                        onPress={() => setTone(tn)}
                                    />
                                ))}
                            </View>

                            <PrimaryButton
                                title={habitId ? t('feedback.generateThis') : t('feedback.generateAll')}
                                icon="✨"
                                tone="primary"
                                size="lg"
                                onPress={generate}
                                loading={generating}
                                style={{ marginTop: spacing.m }}
                            />
                        </Card>

                        <SectionHeader
                            overline={tr ? 'GEÇMİŞ' : 'HISTORY'}
                            title={t('feedback.past')}
                        />
                    </View>
                }
                renderItem={({ item }) => {
                    const rating: -1 | 0 | 1 = (item.rating ?? 0) as -1 | 0 | 1;
                    return (
                        <Card>
                            <Pressable
                                onLongPress={() => copyText(item.feedbackText)}
                                accessibilityRole="button"
                                accessibilityHint={tr ? 'Uzun bas kopyala' : 'Long-press to copy'}
                            >
                                <Text style={[typography.body, styles.feedbackText]}>{item.feedbackText}</Text>
                            </Pressable>
                            <View style={styles.metaRow}>
                                <Text style={typography.caption}>
                                    {new Date(item.generatedAt).toLocaleString()}
                                </Text>
                                <View style={styles.dot} />
                                <Text style={[typography.caption, { color: colors.primary }]}>
                                    {item.source}
                                </Text>
                                <View style={styles.dot} />
                                <Text style={typography.caption}>
                                    {item.consistencyScore}% · {item.streak}d
                                </Text>
                            </View>
                            <View style={styles.ratingRow}>
                                <RatingButton
                                    label="👍"
                                    tone="success"
                                    active={rating === 1}
                                    onPress={() => rate(item.id, rating, 1)}
                                    accessibilityLabel="Rate this feedback helpful"
                                />
                                <RatingButton
                                    label="👎"
                                    tone="danger"
                                    active={rating === -1}
                                    onPress={() => rate(item.id, rating, -1)}
                                    accessibilityLabel="Rate this feedback unhelpful"
                                />
                                <View style={{ flex: 1 }} />
                                <RatingButton
                                    label="🔊"
                                    tone="primary"
                                    active={false}
                                    onPress={() => speak(item.feedbackText)}
                                    accessibilityLabel={tr ? 'Sesli oku' : 'Read aloud'}
                                />
                            </View>
                        </Card>
                    );
                }}
                ListEmptyComponent={
                    <EmptyState
                        icon="🤖"
                        title={t('empty.feedbackTitle')}
                        body={t('empty.feedbackBody')}
                        ctaLabel={habitId ? t('feedback.generateThis') : t('feedback.generateAll')}
                        onCtaPress={generate}
                    />
                }
            />
        </SafeAreaView>
    );
}

interface RatingButtonProps {
    label: string;
    active: boolean;
    onPress: () => void;
    accessibilityLabel: string;
    tone: 'success' | 'danger' | 'primary';
}

function RatingButton({ label, active, onPress, accessibilityLabel, tone }: RatingButtonProps) {
    const bg = active
        ? (tone === 'success' ? colors.successSoft : tone === 'danger' ? colors.errorSoft : colors.primarySoft)
        : colors.surfaceAlt;
    const border = active
        ? (tone === 'success' ? colors.secondary : tone === 'danger' ? colors.error : colors.primary)
        : colors.border;
    return (
        <Pressable
            onPress={onPress}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            accessibilityLabel={accessibilityLabel}
            style={[styles.rateBtn, { backgroundColor: bg, borderColor: border }]}
        >
            <Text style={styles.rateText}>{label}</Text>
        </Pressable>
    );
}

const styles = StyleSheet.create({
    safe: { flex: 1, backgroundColor: colors.background },
    center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background },
    content: { padding: spacing.l, gap: spacing.s, paddingBottom: spacing.xxl },

    chipRow: { flexDirection: 'row', gap: spacing.s, flexWrap: 'wrap' },

    feedbackText: { lineHeight: 24 },
    metaRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.xs,
        marginTop: spacing.s,
        flexWrap: 'wrap',
    },
    dot: {
        width: 3,
        height: 3,
        borderRadius: 999,
        backgroundColor: colors.textMuted,
        opacity: 0.6,
    },

    ratingRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.s,
        marginTop: spacing.m,
    },
    rateBtn: {
        width: 44,
        height: 44,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: radius.pill,
        borderWidth: 1,
    },
    rateText: { fontSize: 18 },
});

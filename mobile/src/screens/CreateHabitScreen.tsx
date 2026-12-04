import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Chip from '../components/Chip';
import PrimaryButton from '../components/PrimaryButton';
import { feedbackService, habitsService, HabitSuggestion } from '../services/api';
import { getLocale, t } from '../services/i18n';
import { showToast } from '../services/toast';
import { hapticTap } from '../services/haptics';
import { colors, elevation, radius, spacing, typography } from '../theme';

const FREQUENCIES = ['daily', 'weekly'] as const;
const TIMES = ['morning', 'afternoon', 'evening', 'anytime'] as const;
const CATEGORIES = ['health', 'productivity', 'mindfulness', 'social', 'recovery', 'general'] as const;
/** Eight Tailwind-inspired accent presets. NULL = default brand tint. */
const COLOR_PRESETS: string[] = [
    '#6C63FF', // brand violet (default)
    '#8B5CF6', // violet
    '#10B981', // emerald
    '#F59E0B', // amber
    '#EF4444', // red
    '#0EA5E9', // sky
    '#EC4899', // pink
    '#14B8A6', // teal
];
const CATEGORY_ICON: Record<(typeof CATEGORIES)[number], string> = {
    health: '💪',
    productivity: '🎯',
    mindfulness: '🧘',
    social: '🫂',
    recovery: '🌱',
    general: '⭐',
};
const TIME_ICON: Record<(typeof TIMES)[number], string> = {
    morning: '🌅',
    afternoon: '☀',
    evening: '🌙',
    anytime: '⏰',
};

interface Template {
    icon: string;
    title: string;
    description: string;
    frequency: (typeof FREQUENCIES)[number];
    timeOfDay: (typeof TIMES)[number];
    category: (typeof CATEGORIES)[number];
}

const TEMPLATES: Template[] = [
    {
        icon: '📖',
        title: 'Daily reading',
        description: 'Read at least 10 pages of any book.',
        frequency: 'daily',
        timeOfDay: 'evening',
        category: 'productivity',
    },
    {
        icon: '🏃',
        title: 'Morning movement',
        description: '20 minutes of light cardio after waking up.',
        frequency: 'daily',
        timeOfDay: 'morning',
        category: 'health',
    },
    {
        icon: '🧘',
        title: '10 min meditation',
        description: 'Sit, breathe, observe — no goals.',
        frequency: 'daily',
        timeOfDay: 'morning',
        category: 'mindfulness',
    },
    {
        icon: '💧',
        title: 'Hydrate',
        description: 'Drink a glass of water with each meal.',
        frequency: 'daily',
        timeOfDay: 'anytime',
        category: 'health',
    },
    {
        icon: '📵',
        title: 'No social media',
        description: 'Stay off social platforms for the full day.',
        frequency: 'daily',
        timeOfDay: 'anytime',
        category: 'recovery',
    },
    {
        icon: '🚭',
        title: 'Quit smoking',
        description: 'Today is a smoke-free day. One urge at a time — wait 10 minutes before deciding.',
        frequency: 'daily',
        timeOfDay: 'anytime',
        category: 'recovery',
    },
    {
        icon: '🍷',
        title: 'No alcohol today',
        description: 'A 24-hour alcohol-free window. If withdrawal symptoms appear, contact a doctor.',
        frequency: 'daily',
        timeOfDay: 'anytime',
        category: 'recovery',
    },
    {
        icon: '☕',
        title: 'No caffeine after noon',
        description: 'Cut afternoon caffeine to restore sleep architecture and reduce craving spikes.',
        frequency: 'daily',
        timeOfDay: 'afternoon',
        category: 'recovery',
    },
    {
        icon: '🌙',
        title: 'Sleep before 23:00',
        description: 'Lights out by 11 PM.',
        frequency: 'daily',
        timeOfDay: 'evening',
        category: 'health',
    },
    {
        icon: '🥗',
        title: 'No processed sugar',
        description: 'Avoid added sugar today.',
        frequency: 'daily',
        timeOfDay: 'anytime',
        category: 'health',
    },
    {
        icon: '🗣️',
        title: 'Weekly call to family',
        description: 'Call someone you love.',
        frequency: 'weekly',
        timeOfDay: 'evening',
        category: 'social',
    },
];

export default function CreateHabitScreen({ navigation, route }: any) {
    const editId: string | undefined = route?.params?.habitId;
    const [title, setTitle] = useState('');
    const [description, setDescription] = useState('');
    const [frequency, setFrequency] = useState<(typeof FREQUENCIES)[number]>('daily');
    const [timeOfDay, setTimeOfDay] = useState<(typeof TIMES)[number]>('anytime');
    const [category, setCategory] = useState<(typeof CATEGORIES)[number]>('general');
    const [weeklyTarget, setWeeklyTarget] = useState<number>(7);
    const [color, setColor] = useState<string>(COLOR_PRESETS[0]);
    const [submitting, setSubmitting] = useState(false);
    const tr = getLocale() === 'tr';

    // AI-powered habit-suggester modal state.
    const [aiOpen, setAiOpen] = useState(false);
    const [aiGoal, setAiGoal] = useState('');
    const [aiLoading, setAiLoading] = useState(false);
    const [aiSuggestions, setAiSuggestions] = useState<HabitSuggestion[] | null>(null);
    const [aiSource, setAiSource] = useState<'openai' | 'groq' | 'rule' | null>(null);

    useEffect(() => {
        if (!editId) return;
        habitsService
            .get(editId)
            .then((h) => {
                setTitle(h.title);
                setDescription(h.description ?? '');
                setFrequency((h.frequency as 'daily' | 'weekly') ?? 'daily');
                setTimeOfDay((h.timeOfDay as (typeof TIMES)[number]) ?? 'anytime');
                setCategory((h.category as (typeof CATEGORIES)[number]) ?? 'general');
                setWeeklyTarget(typeof h.weeklyTarget === 'number' ? h.weeklyTarget : 7);
                if (h.color) setColor(h.color);
            })
            .catch(() => undefined);
    }, [editId]);

    const applyTemplate = (template: Template) => {
        setTitle(template.title);
        setDescription(template.description);
        setFrequency(template.frequency);
        setTimeOfDay(template.timeOfDay);
        setCategory(template.category);
    };

    const runAiSuggest = async () => {
        const trimmed = aiGoal.trim();
        if (trimmed.length < 2) {
            showToast(tr ? 'Bir hedef yaz' : 'Type a goal', 'info');
            return;
        }
        hapticTap();
        setAiLoading(true);
        setAiSuggestions(null);
        setAiSource(null);
        try {
            const res = await feedbackService.suggestHabits(trimmed, getLocale());
            if (res.crisis) {
                setAiOpen(false);
                navigation.navigate('Crisis');
                return;
            }
            setAiSuggestions(res.suggestions);
            setAiSource(res.source);
        } catch (err: any) {
            Alert.alert(t('common.error'), err?.response?.data?.message ?? 'Failed to generate suggestions.');
        } finally {
            setAiLoading(false);
        }
    };

    const applySuggestion = (s: HabitSuggestion) => {
        setTitle(s.title);
        setDescription(s.reason);
        setFrequency(s.frequency);
        setTimeOfDay(s.timeOfDay);
        setCategory(s.category as (typeof CATEGORIES)[number]);
        setAiOpen(false);
        setAiSuggestions(null);
        setAiGoal('');
        showToast(tr ? '✨ AI önerisi forma dolduruldu' : '✨ AI suggestion applied', 'success');
    };

    const submit = async () => {
        if (!title.trim()) {
            Alert.alert(tr ? 'Başlık gerekli' : 'Title required', tr ? 'Alışkanlığa bir isim ver.' : 'Give the habit a name.');
            return;
        }
        setSubmitting(true);
        try {
            const payload = {
                title: title.trim(),
                description: description.trim() || undefined,
                frequency,
                timeOfDay,
                category,
                weeklyTarget,
                color,
            };
            if (editId) {
                await habitsService.update(editId, payload);
            } else {
                await habitsService.create(payload);
            }
            navigation.goBack();
        } catch (err: any) {
            Alert.alert('Error', err?.response?.data?.message ?? 'Failed to save habit.');
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <SafeAreaView style={styles.safe} edges={['bottom']}>
            <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
                {!editId ? (
                    <>
                        <Pressable
                            onPress={() => { hapticTap(); setAiOpen(true); }}
                            accessibilityRole="button"
                            accessibilityLabel={tr ? 'AI ile alışkanlık öner' : 'Suggest a habit with AI'}
                            style={({ pressed }) => [styles.aiCta, pressed ? { opacity: 0.85 } : null]}
                        >
                            <View style={styles.aiCtaStripe} />
                            <Text style={styles.aiCtaIcon}>✨</Text>
                            <View style={{ flex: 1 }}>
                                <Text style={typography.overline}>{tr ? 'AI KOÇ' : 'AI COACH'}</Text>
                                <Text style={[typography.h3, { marginTop: spacing.xxs }]}>
                                    {tr ? 'AI ile öner' : 'Suggest with AI'}
                                </Text>
                                <Text style={[typography.caption, { marginTop: spacing.xxs }]}>
                                    {tr
                                        ? 'Hedefini tek cümleyle yaz — 3 atomik alışkanlık önereyim.'
                                        : 'Write your goal in one sentence — I will propose 3 atomic habits.'}
                                </Text>
                            </View>
                            <Text style={styles.aiCtaChevron}>›</Text>
                        </Pressable>

                        <Text style={[typography.overline, { marginTop: spacing.l }]}>{tr ? 'HIZLI BAŞLA' : 'QUICK START'}</Text>
                        <Text style={[typography.h3, { marginTop: spacing.xxs }]}>{t('create.quickStart')}</Text>
                        <Text style={[typography.caption, { marginTop: spacing.xxs, marginBottom: spacing.s }]}>
                            {t('create.quickStartHint')}
                        </Text>
                        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.templateRow}>
                            {TEMPLATES.map((tpl) => (
                                <Pressable
                                    key={tpl.title}
                                    style={({ pressed }) => [styles.templateCard, pressed ? { opacity: 0.85 } : null]}
                                    onPress={() => applyTemplate(tpl)}
                                    accessibilityRole="button"
                                    accessibilityLabel={`${tpl.title} template`}
                                    accessibilityHint={`Fills the form with ${tpl.title}`}
                                >
                                    <Text style={styles.templateIcon}>{tpl.icon}</Text>
                                    <Text style={typography.bodyStrong} numberOfLines={1}>{tpl.title}</Text>
                                    <Text style={typography.caption} numberOfLines={2}>
                                        {tpl.description}
                                    </Text>
                                </Pressable>
                            ))}
                        </ScrollView>
                    </>
                ) : null}

                <View style={{ marginTop: spacing.l, gap: spacing.s }}>
                    <Field label={t('create.title')}>
                        <TextInput
                            style={styles.input}
                            value={title}
                            onChangeText={setTitle}
                            placeholder={tr ? 'örn. 10 sayfa oku' : 'e.g. Read 10 pages'}
                            placeholderTextColor={colors.textMuted}
                            accessibilityLabel={t('create.title')}
                        />
                    </Field>

                    <Field label={t('create.description')}>
                        <TextInput
                            style={[styles.input, { height: 96, textAlignVertical: 'top' }]}
                            value={description}
                            onChangeText={setDescription}
                            placeholder={tr ? 'Bu neden senin için önemli?' : 'Why does this matter to you?'}
                            placeholderTextColor={colors.textMuted}
                            multiline
                            accessibilityLabel={t('create.description')}
                        />
                    </Field>

                    <Field label={tr ? 'Kategori' : 'Category'}>
                        <View style={styles.chipRow}>
                            {CATEGORIES.map((c) => (
                                <Chip
                                    key={c}
                                    icon={CATEGORY_ICON[c]}
                                    label={c}
                                    selected={category === c}
                                    onPress={() => setCategory(c)}
                                />
                            ))}
                        </View>
                    </Field>

                    <Field label={t('create.frequency')}>
                        <View style={styles.chipRow}>
                            {FREQUENCIES.map((f) => (
                                <Chip key={f} label={f} selected={frequency === f} onPress={() => setFrequency(f)} />
                            ))}
                        </View>
                    </Field>

                    <Field label={t('create.timeOfDay')}>
                        <View style={styles.chipRow}>
                            {TIMES.map((tm) => (
                                <Chip key={tm} icon={TIME_ICON[tm]} label={tm} selected={timeOfDay === tm} onPress={() => setTimeOfDay(tm)} />
                            ))}
                        </View>
                    </Field>

                    <Field label={tr ? 'Haftalık hedef (gün)' : 'Weekly target (days)'}>
                        <View style={styles.chipRow}>
                            {[1, 2, 3, 4, 5, 6, 7].map((n) => (
                                <Chip
                                    key={n}
                                    label={String(n)}
                                    selected={weeklyTarget === n}
                                    onPress={() => setWeeklyTarget(n)}
                                />
                            ))}
                        </View>
                    </Field>

                    <Field label={tr ? 'Vurgu rengi' : 'Accent color'}>
                        <View style={styles.colorRow}>
                            {COLOR_PRESETS.map((c) => {
                                const selected = color === c;
                                return (
                                    <Pressable
                                        key={c}
                                        onPress={() => setColor(c)}
                                        accessibilityRole="radio"
                                        accessibilityState={{ selected }}
                                        accessibilityLabel={`Color ${c}`}
                                        style={[
                                            styles.colorDot,
                                            { backgroundColor: c },
                                            selected ? styles.colorDotSelected : null,
                                        ]}
                                    >
                                        {selected ? <Text style={styles.colorCheck}>✓</Text> : null}
                                    </Pressable>
                                );
                            })}
                        </View>
                    </Field>
                </View>

                <PrimaryButton
                    title={editId ? (t('common.save') as string) : (t('create.create') as string)}
                    icon={editId ? '💾' : '✓'}
                    tone="primary"
                    size="lg"
                    onPress={submit}
                    loading={submitting}
                    style={{ marginTop: spacing.xl }}
                />
            </ScrollView>

            <Modal visible={aiOpen} animationType="slide" transparent onRequestClose={() => setAiOpen(false)}>
                <View style={styles.modalBackdrop}>
                    <View style={styles.modalCard}>
                        <View style={styles.modalHandle} />
                        <View style={styles.modalHeader}>
                            <View style={{ flex: 1 }}>
                                <Text style={typography.overline}>{tr ? 'AI KOÇ' : 'AI COACH'}</Text>
                                <Text style={typography.h2}>
                                    ✨ {tr ? 'AI ile öner' : 'Suggest with AI'}
                                </Text>
                            </View>
                            <Pressable
                                onPress={() => setAiOpen(false)}
                                accessibilityRole="button"
                                accessibilityLabel={tr ? 'Kapat' : 'Close'}
                                hitSlop={12}
                                style={styles.modalClose}
                            >
                                <Text style={styles.modalCloseText}>✕</Text>
                            </Pressable>
                        </View>
                        <Text style={[typography.body, { marginVertical: spacing.s }]}>
                            {tr
                                ? 'Örn: "daha iyi uyumak istiyorum" veya "sigarayı bırakmak istiyorum"'
                                : 'e.g. "I want to sleep better" or "I want to quit smoking"'}
                        </Text>
                        <TextInput
                            style={styles.input}
                            value={aiGoal}
                            onChangeText={setAiGoal}
                            placeholder={tr ? 'Hedefin nedir?' : 'What is your goal?'}
                            placeholderTextColor={colors.textMuted}
                            autoFocus
                            onSubmitEditing={runAiSuggest}
                            returnKeyType="search"
                            maxLength={200}
                            accessibilityLabel={tr ? 'Hedefin' : 'Your goal'}
                        />
                        <PrimaryButton
                            title={tr ? 'Öneri al' : 'Get suggestions'}
                            icon="✨"
                            tone="primary"
                            size="lg"
                            onPress={runAiSuggest}
                            loading={aiLoading}
                            style={{ marginTop: spacing.s }}
                        />

                        {aiLoading ? (
                            <View style={{ marginTop: spacing.l, alignItems: 'center' }}>
                                <ActivityIndicator color={colors.primary} />
                            </View>
                        ) : null}

                        {aiSuggestions && !aiLoading ? (
                            <ScrollView style={{ marginTop: spacing.m, maxHeight: 360 }}>
                                {aiSource ? (
                                    <View style={styles.sourceBadge}>
                                        <Text style={[typography.micro, { color: colors.primary }]}>
                                            {aiSource === 'openai'
                                                ? (tr ? '🤖 OPENAI ÜRETTİ' : '🤖 GENERATED BY OPENAI')
                                                : aiSource === 'groq'
                                                    ? (tr ? '⚡ GROQ ÜRETTİ' : '⚡ GENERATED BY GROQ')
                                                    : (tr ? '📚 YEREL KÜTÜPHANE' : '📚 FROM LOCAL LIBRARY')}
                                        </Text>
                                    </View>
                                ) : null}
                                {aiSuggestions.map((s, i) => (
                                    <Pressable
                                        key={`${s.title}-${i}`}
                                        onPress={() => applySuggestion(s)}
                                        accessibilityRole="button"
                                        accessibilityLabel={`${s.title}: ${s.reason}`}
                                        style={({ pressed }) => [styles.suggestionCard, pressed ? { backgroundColor: colors.primarySoft } : null]}
                                    >
                                        <Text style={typography.bodyStrong}>{s.title}</Text>
                                        <Text style={[typography.caption, { marginTop: spacing.xs }]}>
                                            {CATEGORY_ICON[s.category as (typeof CATEGORIES)[number]] ?? '⭐'}{' '}
                                            {s.category} · {s.frequency} · {s.timeOfDay}
                                        </Text>
                                        <Text style={[typography.body, { marginTop: spacing.xs, color: colors.textSecondary }]}>
                                            {s.reason}
                                        </Text>
                                        <Text style={[typography.label, { marginTop: spacing.s, color: colors.primary }]}>
                                            {tr ? 'Bunu kullan →' : 'Use this →'}
                                        </Text>
                                    </Pressable>
                                ))}
                            </ScrollView>
                        ) : null}
                    </View>
                </View>
            </Modal>
        </SafeAreaView>
    );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
    return (
        <View style={{ gap: spacing.xxs }}>
            <Text style={typography.label}>{label}</Text>
            {children}
        </View>
    );
}

const styles = StyleSheet.create({
    safe: { flex: 1, backgroundColor: colors.background },
    content: { padding: spacing.l, gap: spacing.s, paddingBottom: spacing.xxl },

    input: {
        backgroundColor: colors.surfaceAlt,
        color: colors.text,
        borderRadius: radius.m,
        padding: spacing.m,
        borderWidth: 1,
        borderColor: colors.border,
        fontSize: 16,
    },

    chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.s },

    templateRow: { gap: spacing.s, paddingVertical: spacing.s, paddingRight: spacing.l },
    templateCard: {
        width: 168,
        padding: spacing.m,
        backgroundColor: colors.surface,
        borderRadius: radius.l,
        borderWidth: 1,
        borderColor: colors.border,
        gap: spacing.xs,
        ...elevation.sm,
    },
    templateIcon: { fontSize: 32 },

    colorRow: { flexDirection: 'row', gap: spacing.s, flexWrap: 'wrap' },
    colorDot: {
        width: 44,
        height: 44,
        borderRadius: radius.pill,
        borderWidth: 2,
        borderColor: 'transparent',
        alignItems: 'center',
        justifyContent: 'center',
    },
    colorDotSelected: {
        borderColor: colors.text,
    },
    colorCheck: { color: '#FFFFFF', fontWeight: '900', fontSize: 16 },

    aiCta: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.m,
        padding: spacing.l,
        borderRadius: radius.l,
        borderWidth: 1,
        borderColor: colors.borderSubtle,
        backgroundColor: colors.surface,
        marginBottom: spacing.s,
        position: 'relative',
        overflow: 'hidden',
        ...elevation.sm,
    },
    aiCtaStripe: {
        position: 'absolute',
        left: 0, top: 0, bottom: 0,
        width: 4,
        backgroundColor: colors.primary,
    },
    aiCtaIcon: { fontSize: 36 },
    aiCtaChevron: { fontSize: 28, color: colors.primary, fontWeight: '700' },

    modalBackdrop: {
        flex: 1,
        backgroundColor: colors.overlay,
        justifyContent: 'flex-end',
    },
    modalCard: {
        backgroundColor: colors.background,
        borderTopLeftRadius: radius.xl,
        borderTopRightRadius: radius.xl,
        padding: spacing.l,
        maxHeight: '90%',
        borderTopWidth: 1,
        borderLeftWidth: 1,
        borderRightWidth: 1,
        borderColor: colors.border,
        ...elevation.lg,
    },
    modalHandle: {
        alignSelf: 'center',
        width: 40,
        height: 4,
        borderRadius: 2,
        backgroundColor: colors.border,
        marginBottom: spacing.m,
    },
    modalHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        marginBottom: spacing.s,
    },
    modalClose: {
        width: 36,
        height: 36,
        borderRadius: radius.pill,
        backgroundColor: colors.surfaceAlt,
        alignItems: 'center',
        justifyContent: 'center',
    },
    modalCloseText: { fontSize: 16, color: colors.textSecondary },

    sourceBadge: {
        alignSelf: 'flex-start',
        backgroundColor: colors.primarySoft,
        paddingHorizontal: spacing.s,
        paddingVertical: spacing.xxs,
        borderRadius: radius.pill,
        marginBottom: spacing.s,
    },
    suggestionCard: {
        padding: spacing.m,
        backgroundColor: colors.surfaceAlt,
        borderRadius: radius.m,
        borderWidth: 1,
        borderColor: colors.borderSubtle,
        marginBottom: spacing.s,
    },
});

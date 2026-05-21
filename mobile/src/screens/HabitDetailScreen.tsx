import React, { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Linking, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import Card from '../components/Card';
import PrimaryButton from '../components/PrimaryButton';
import SectionHeader from '../components/SectionHeader';
import MoodPicker from '../components/MoodPicker';
import MoodInsight from '../components/MoodInsight';
import Heatmap from '../components/Heatmap';
import GlossaryTerm from '../components/GlossaryTerm';
import WeekdayInsight from '../components/WeekdayInsight';
import { hapticSuccess, hapticTap, hapticWarning } from '../services/haptics';
import { showToast } from '../services/toast';
import { feedbackService, habitsService, trackingService, Habit, HabitLog } from '../services/api';
import { buildStreakShareText, shareText } from '../services/share';
import { getLocale, t } from '../services/i18n';
import { colors, radius, spacing, typography } from '../theme';

import { localDaysAgoIso, localIsoDate, todayIso } from '../services/dates';
const isoToday = () => todayIso();

export default function HabitDetailScreen({ route, navigation }: any) {
    const { habitId } = route.params;
    const [habit, setHabit] = useState<Habit | null>(null);
    const [logs, setLogs] = useState<HabitLog[]>([]);
    const [loading, setLoading] = useState(true);
    const [logging, setLogging] = useState(false);
    const [mood, setMood] = useState<number | undefined>(undefined);
    const [notes, setNotes] = useState('');
    const [selectedDate, setSelectedDate] = useState<string>(todayIso());
    const tr = getLocale() === 'tr';

    const load = useCallback(async () => {
        try {
            const [h, data] = await Promise.all([
                habitsService.get(habitId).catch(() => null),
                trackingService.history(habitId),
            ]);
            setHabit(h);
            setLogs(data);
            const today = data.find((l) => l.date === isoToday());
            if (today) {
                setMood(today.moodScore);
                setNotes(today.notes ?? '');
            }
        } finally {
            setLoading(false);
        }
    }, [habitId]);

    const computeStreak = (): number => {
        const dayMs = 86400000;
        const completed = new Set(logs.filter((l) => l.completed && !l.frozen).map((l) => l.date));
        const frozen = new Set(logs.filter((l) => l.frozen).map((l) => l.date));
        let streak = 0;
        for (let i = 0; i < 365; i++) {
            const d = localDaysAgoIso(i);
            if (completed.has(d)) streak++;
            else if (frozen.has(d)) continue;
            else if (i === 0) continue;
            else break;
        }
        return streak;
    };

    const onShare = async () => {
        if (!habit) return;
        const streak = computeStreak();
        const message = buildStreakShareText(habit.title, streak, getLocale() as 'en' | 'tr');
        await shareText(message, tr ? 'Reveil serim' : 'My Reveil streak');
    };

    const onShareCard = async () => {
        if (!habit) return;
        try {
            const svg = await feedbackService.shareCardSvg(habit.id, getLocale() as 'en' | 'tr');
            // Lazy-import the Expo modules so this still works in test environments.
            let Sharing: any = null;
            let FileSystem: any = null;
            try {
                Sharing = require('expo-sharing');
                try { FileSystem = require('expo-file-system/legacy'); }
                catch { FileSystem = require('expo-file-system'); }
            } catch { /* not available */ }
            if (FileSystem && Sharing && (await Sharing.isAvailableAsync())) {
                const path = `${FileSystem.cacheDirectory}reveil-card-${habit.id}.svg`;
                await FileSystem.writeAsStringAsync(path, svg, {
                    encoding: FileSystem.EncodingType?.UTF8 ?? 'utf8',
                });
                await Sharing.shareAsync(path, {
                    mimeType: 'image/svg+xml',
                    dialogTitle: tr ? 'Reveil kartını paylaş' : 'Share Reveil card',
                });
                return;
            }
            // Fallback to plain text share if file APIs are missing.
            const message = buildStreakShareText(habit.title, computeStreak(), getLocale() as 'en' | 'tr');
            await shareText(message, tr ? 'Reveil kartım' : 'My Reveil card');
        } catch (err: any) {
            Alert.alert('Error', err?.response?.data?.message ?? err?.message ?? 'Failed.');
        }
    };

    const callNumber = async (raw: string) => {
        const cleaned = raw.replace(/[^0-9+]/g, '');
        const url = `tel:${cleaned}`;
        try {
            const supported = await Linking.canOpenURL(url);
            if (supported) {
                await Linking.openURL(url);
            } else {
                Alert.alert(
                    tr ? 'Bu cihazda arama desteklenmiyor' : 'Calling not supported on this device',
                    cleaned,
                );
            }
        } catch {
            Alert.alert(tr ? 'Hata' : 'Error', cleaned);
        }
    };

    const openCrisisHelp = () => {
        hapticTap();
        const lines: { labelKey: string; number: string }[] = [
            { labelKey: 'recovery.crisisYedam', number: '115' },
            { labelKey: 'recovery.crisisSabim', number: '184' },
            { labelKey: 'recovery.crisisEmergency', number: '112' },
            { labelKey: 'recovery.crisisIntl988', number: '988' },
            { labelKey: 'recovery.crisisSamaritans', number: '116123' },
        ];
        const buttons: { text: string; onPress: () => void }[] = [
            {
                text: tr ? '🧘 Sakinleş (nefes)' : '🧘 Slow down (breathing)',
                onPress: () => { navigation.navigate('Breathing'); },
            },
            ...lines.map((ln) => ({
                text: t(ln.labelKey),
                onPress: () => { void callNumber(ln.number); },
            })),
        ];
        buttons.push({ text: t('recovery.crisisClose'), onPress: () => undefined });
        Alert.alert(
            t('recovery.crisisTitle'),
            `${t('recovery.crisisBody')}\n\n⚠️ ${t('recovery.crisisDisclaimer')}`,
            buttons,
            { cancelable: true },
        );
    };

    const togglePause = async () => {
        if (!habit) return;
        try {
            const updated = await habitsService.update(habit.id, {
                active: !(habit.active ?? true),
                pausedUntil: null,
            });
            setHabit(updated);
        } catch (err: any) {
            Alert.alert('Error', err?.response?.data?.message ?? 'Failed.');
        }
    };

    const pauseForDays = async (days: number) => {
        if (!habit) return;
        const until = localIsoDate(new Date(Date.now() + days * 86400000));
        try {
            const updated = await habitsService.update(habit.id, { pausedUntil: until, active: false });
            setHabit(updated);
        } catch (err: any) {
            Alert.alert('Error', err?.response?.data?.message ?? 'Failed.');
        }
    };

    const resume = async () => {
        if (!habit) return;
        try {
            const updated = await habitsService.update(habit.id, { pausedUntil: null, active: true });
            setHabit(updated);
        } catch (err: any) {
            Alert.alert('Error', err?.response?.data?.message ?? 'Failed.');
        }
    };

    useFocusEffect(
        useCallback(() => {
            setLoading(true);
            load();
        }, [load]),
    );

    const targetLog = logs.find((l) => l.date === selectedDate);

    // Whenever the user picks a different date, hydrate inputs from that date's log.
    React.useEffect(() => {
        const log = logs.find((l) => l.date === selectedDate);
        setMood(log?.moodScore);
        setNotes(log?.notes ?? '');
    }, [selectedDate, logs]);

    const markToday = async (completed: boolean) => {
        setLogging(true);
        try {
            await trackingService.log({
                habitId,
                date: selectedDate,
                completed,
                frozen: false,
                moodScore: mood,
                notes: notes.trim() || undefined,
            });
            if (completed) {
                hapticSuccess();
                showToast(tr ? '✓ Tamam — bugün senin' : '✓ Done — today is yours', 'success');
            } else {
                hapticTap();
            }
            await load();
        } catch (err: any) {
            Alert.alert('Error', err?.response?.data?.message ?? 'Failed to log.');
        } finally {
            setLogging(false);
        }
    };

    const freezeToday = async () => {
        setLogging(true);
        try {
            await trackingService.log({
                habitId,
                date: selectedDate,
                completed: false,
                frozen: true,
                notes: notes.trim() || undefined,
            });
            hapticWarning();
            showToast(tr ? '❄️ Donduruldu — seri korunuyor' : '❄️ Frozen — your streak is safe', 'info');
            await load();
        } catch (err: any) {
            Alert.alert('Error', err?.response?.data?.message ?? 'Failed to freeze.');
        } finally {
            setLogging(false);
        }
    };

    const deleteHabit = async () => {
        Alert.alert(tr ? 'Alışkanlığı sil' : 'Delete habit', tr ? 'Alışkanlık ve geçmişi tamamen kaldırılır.' : 'This removes the habit and its history.', [
            { text: tr ? 'İptal' : 'Cancel', style: 'cancel' },
            {
                text: tr ? 'Sil' : 'Delete',
                style: 'destructive',
                onPress: async () => {
                    try {
                        await habitsService.remove(habitId);
                        navigation.goBack();
                    } catch (err: any) {
                        Alert.alert('Error', err?.response?.data?.message ?? 'Failed to delete.');
                    }
                },
            },
        ]);
    };

    if (loading) {
        return (
            <View style={styles.center}>
                <ActivityIndicator color={colors.primary} />
            </View>
        );
    }

    const status = targetLog?.frozen
        ? { text: tr ? '❄️ Donduruldu' : '❄️ Frozen',     tone: colors.secondary }
        : targetLog?.completed
            ? { text: t('habit.doneToday'),                 tone: colors.secondary }
            : { text: t('habit.notLogged'),                 tone: colors.textMuted };

    return (
        <SafeAreaView style={styles.safe} edges={['bottom']}>
            <FlatList
                data={logs}
                keyExtractor={(l) => l.id}
                contentContainerStyle={styles.content}
                ItemSeparatorComponent={() => <View style={{ height: spacing.s }} />}
                ListHeaderComponent={
                    <View style={{ gap: spacing.m }}>
                        {habit && habit.active === false ? (
                            <Card tone="warning">
                                <Text style={[typography.bodyStrong, { color: colors.warning }]}>
                                    {tr ? '⏸️ Bu alışkanlık duraklatıldı' : '⏸️ This habit is paused'}
                                </Text>
                                {habit.pausedUntil ? (
                                    <Text style={[typography.caption, { marginTop: spacing.xs }]}>
                                        {tr ? `Otomatik devam: ${habit.pausedUntil}` : `Auto-resumes on ${habit.pausedUntil}`}
                                    </Text>
                                ) : (
                                    <Text style={[typography.caption, { marginTop: spacing.xs }]}>
                                        {tr
                                            ? 'Hatırlatmalar gönderilmiyor ve dashboard\'da gizli. Geçmiş korunuyor.'
                                            : 'Reminders are paused and the habit is hidden from dashboard rollups. History is preserved.'}
                                    </Text>
                                )}
                                <PrimaryButton
                                    title={tr ? '▶ Şimdi devam ettir' : '▶ Resume now'}
                                    tone="tonal"
                                    size="md"
                                    onPress={resume}
                                    style={{ marginTop: spacing.m }}
                                />
                            </Card>
                        ) : null}

                        {habit?.category === 'recovery' ? (
                            <Card tone="warning">
                                <Text style={[typography.bodyStrong, { color: colors.warning }]}>
                                    🆘  {t('recovery.crisisCta')}
                                </Text>
                                <Text style={[typography.caption, { marginTop: spacing.xs }]}>
                                    {tr
                                        ? 'Bir kriz anında, yargı olmadan konuşabileceğin destek hatları.'
                                        : 'In a crisis moment, lines you can reach with zero judgment.'}
                                </Text>
                                <PrimaryButton
                                    title={t('recovery.crisisCta')}
                                    icon="🆘"
                                    tone="danger"
                                    size="md"
                                    onPress={openCrisisHelp}
                                    accessibilityLabel={t('recovery.crisisCta')}
                                    style={{ marginTop: spacing.m }}
                                />
                            </Card>
                        ) : null}

                        {/* Logging hero — date nav + status + mood + notes + actions */}
                        <Card
                            style={habit?.color ? { borderLeftWidth: 4, borderLeftColor: habit.color } : undefined}
                            elevation="md"
                        >
                            <View style={styles.dateNavRow}>
                                <DateNavBtn
                                    label="‹"
                                    accessibilityLabel="Previous day"
                                    onPress={() => setSelectedDate(localDaysAgoIso(1, new Date(selectedDate + 'T00:00:00')))}
                                />
                                <View style={styles.dateLabelWrap}>
                                    <Text style={typography.overline}>
                                        {selectedDate === isoToday() ? (tr ? 'BUGÜN' : 'TODAY') : (tr ? 'KAYIT' : 'LOG')}
                                    </Text>
                                    <Text style={typography.h3}>
                                        {selectedDate === isoToday() ? (tr ? 'Bugün' : 'Today') : selectedDate}
                                    </Text>
                                </View>
                                <DateNavBtn
                                    label="›"
                                    accessibilityLabel="Next day"
                                    disabled={selectedDate >= isoToday()}
                                    onPress={() => {
                                        const next = localDaysAgoIso(-1, new Date(selectedDate + 'T00:00:00'));
                                        if (next <= isoToday()) setSelectedDate(next);
                                    }}
                                />
                            </View>
                            {selectedDate !== isoToday() ? (
                                <PrimaryButton
                                    title={tr ? 'Bugüne dön' : 'Jump to today'}
                                    tone="tonal"
                                    size="sm"
                                    onPress={() => setSelectedDate(isoToday())}
                                    style={{ marginTop: spacing.s }}
                                />
                            ) : null}

                            <View style={[styles.statusPill, { backgroundColor: status.tone === colors.textMuted ? colors.surfaceAlt : colors.successSoft }]}>
                                <Text style={[typography.bodyStrong, { color: status.tone, textAlign: 'center' }]}>
                                    {status.text}
                                </Text>
                            </View>

                            <MoodPicker value={mood} onChange={setMood} />

                            <Text style={[typography.label, { marginTop: spacing.m }]}>{t('habit.notes')}</Text>
                            <TextInput
                                style={styles.input}
                                value={notes}
                                onChangeText={setNotes}
                                multiline
                                placeholder={t('habit.notesHint')}
                                placeholderTextColor={colors.textMuted}
                                accessibilityLabel={t('habit.notes')}
                            />

                            <PrimaryButton
                                title={t('habit.markDone')}
                                icon="✓"
                                tone="success"
                                size="lg"
                                onPress={() => markToday(true)}
                                loading={logging}
                                style={{ marginTop: spacing.m }}
                            />
                            <View style={styles.secondaryRow}>
                                <PrimaryButton
                                    title={t('habit.skip')}
                                    tone="ghost"
                                    size="md"
                                    onPress={() => markToday(false)}
                                    loading={logging}
                                    style={{ flex: 1 }}
                                />
                                <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>
                                    <PrimaryButton
                                        title={tr ? '❄ Dondur' : '❄ Freeze'}
                                        tone="ghost"
                                        size="md"
                                        onPress={freezeToday}
                                        loading={logging}
                                        accessibilityHint="Skip today without breaking your streak."
                                        style={{ flex: 1 }}
                                    />
                                    <GlossaryTerm term="freeze" />
                                </View>
                            </View>
                        </Card>

                        <View style={styles.secondaryRow}>
                            <PrimaryButton
                                title={t('habit.getFeedback')}
                                icon="🤖"
                                tone="tonal"
                                size="md"
                                onPress={() => navigation.navigate('Feedback', { habitId })}
                                style={{ flex: 1 }}
                            />
                            <PrimaryButton
                                title={tr ? 'Düzenle' : 'Edit'}
                                icon="✎"
                                tone="ghost"
                                size="md"
                                onPress={() => navigation.navigate('CreateHabit', { habitId })}
                                style={{ flex: 1 }}
                            />
                        </View>
                        <View style={styles.secondaryRow}>
                            <PrimaryButton
                                title={tr ? 'Seri paylaş' : 'Share streak'}
                                icon="🔥"
                                tone="ghost"
                                size="md"
                                onPress={onShare}
                                accessibilityHint="Share your current streak via the OS share sheet."
                                style={{ flex: 1 }}
                            />
                            <PrimaryButton
                                title={tr ? 'Kart' : 'Card'}
                                icon="🖼"
                                tone="ghost"
                                size="md"
                                onPress={onShareCard}
                                accessibilityHint="Download a shareable progress card image."
                                style={{ flex: 1 }}
                            />
                        </View>

                        {logs.length > 0 ? (
                            <View>
                                <SectionHeader overline={tr ? 'GEÇMİŞ' : 'CALENDAR'} title={tr ? '30 gün ısı haritası' : '30-day heatmap'} />
                                <Card style={{ marginTop: spacing.s }}>
                                    <Heatmap logs={logs} accent={habit?.color || undefined} />
                                </Card>
                            </View>
                        ) : null}

                        {logs.length >= 3 ? (
                            <Card>
                                <MoodInsight logs={logs} />
                            </Card>
                        ) : null}

                        {logs.length >= 7 ? (
                            <Card>
                                <WeekdayInsight logs={logs} />
                            </Card>
                        ) : null}

                        <SectionHeader overline={tr ? 'KAYITLAR' : 'LOGS'} title={t('habit.history')} />
                    </View>
                }
                renderItem={({ item }) => (
                    <Card style={styles.logRow}>
                        <Pressable
                            style={{ flex: 1 }}
                            accessibilityRole="button"
                            accessibilityHint="Edit this day's log"
                            onPress={() => setSelectedDate(item.date)}
                        >
                            <Text style={typography.bodyStrong}>{item.date}</Text>
                            {item.notes ? (
                                <Text style={[typography.caption, { marginTop: spacing.xxs }]} numberOfLines={2}>{item.notes}</Text>
                            ) : null}
                        </Pressable>
                        <View style={{ alignItems: 'flex-end', gap: spacing.xxs }}>
                            <View style={[
                                styles.logChip,
                                item.frozen ? { backgroundColor: colors.successSoft }
                                : item.completed ? { backgroundColor: colors.successSoft }
                                : { backgroundColor: colors.warningSoft },
                            ]}>
                                <Text style={[typography.micro, {
                                    color: item.frozen ? colors.secondary : item.completed ? colors.secondary : colors.warning,
                                }]}>
                                    {item.frozen ? '❄ ' + (tr ? 'DONDURULDU' : 'FROZEN')
                                        : item.completed ? (t('habit.completed') as string).toUpperCase()
                                        : (t('habit.skipped') as string).toUpperCase()}
                                </Text>
                            </View>
                            {item.moodScore ? <Text style={typography.micro}>mood {item.moodScore}/10</Text> : null}
                            <Pressable
                                onPress={() => {
                                    Alert.alert(
                                        tr ? 'Bu kaydı sil?' : 'Delete this log?',
                                        item.date,
                                        [
                                            { text: tr ? 'İptal' : 'Cancel', style: 'cancel' },
                                            {
                                                text: tr ? 'Sil' : 'Delete',
                                                style: 'destructive',
                                                onPress: async () => {
                                                    await trackingService.removeLog(item.id);
                                                    await load();
                                                },
                                            },
                                        ],
                                    );
                                }}
                                accessibilityRole="button"
                                accessibilityLabel="Delete log"
                                hitSlop={8}
                                style={{ paddingTop: spacing.xs }}
                            >
                                <Text style={{ color: colors.error, fontSize: 14 }}>🗑</Text>
                            </Pressable>
                        </View>
                    </Card>
                )}
                ListEmptyComponent={
                    <Text style={[typography.body, { textAlign: 'center', color: colors.textMuted }]}>
                        {tr ? 'Henüz kayıt yok.' : 'No history yet.'}
                    </Text>
                }
                ListFooterComponent={
                    <View style={{ marginTop: spacing.xl, gap: spacing.s }}>
                        {habit?.active !== false ? (
                            <>
                                <Text style={typography.overline}>{tr ? 'DURAKLAT' : 'PAUSE'}</Text>
                                <View style={[styles.secondaryRow, { marginTop: spacing.xxs }]}>
                                    <PrimaryButton title={tr ? '3 gün' : '3 days'}  tone="ghost" size="sm" onPress={() => pauseForDays(3)}  style={{ flex: 1 }} />
                                    <PrimaryButton title={tr ? '7 gün' : '7 days'}  tone="ghost" size="sm" onPress={() => pauseForDays(7)}  style={{ flex: 1 }} />
                                    <PrimaryButton title={tr ? '14 gün' : '14 days'} tone="ghost" size="sm" onPress={() => pauseForDays(14)} style={{ flex: 1 }} />
                                </View>
                            </>
                        ) : null}
                        <PrimaryButton
                            title={
                                habit?.active === false
                                    ? (tr ? '▶ Devam ettir' : '▶ Resume habit')
                                    : (tr ? '⏸ Süresiz duraklat' : '⏸ Pause indefinitely')
                            }
                            tone="ghost"
                            size="md"
                            onPress={togglePause}
                        />
                        <PrimaryButton title={t('habit.delete')} tone="danger" size="md" onPress={deleteHabit} />
                    </View>
                }
            />
        </SafeAreaView>
    );
}

function DateNavBtn({ label, onPress, disabled, accessibilityLabel }: { label: string; onPress: () => void; disabled?: boolean; accessibilityLabel: string }) {
    return (
        <Pressable
            onPress={onPress}
            disabled={disabled}
            accessibilityRole="button"
            accessibilityLabel={accessibilityLabel}
            accessibilityState={{ disabled: !!disabled }}
            style={({ pressed }) => [
                styles.dateNavBtn,
                disabled ? { opacity: 0.35 } : null,
                pressed && !disabled ? { backgroundColor: colors.primarySoft } : null,
            ]}
        >
            <Text style={[typography.h2, { color: colors.primary, lineHeight: 24 }]}>{label}</Text>
        </Pressable>
    );
}

const styles = StyleSheet.create({
    safe: { flex: 1, backgroundColor: colors.background },
    center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background },
    content: { padding: spacing.l, gap: spacing.s, paddingBottom: spacing.xxl },

    secondaryRow: { flexDirection: 'row', gap: spacing.s, marginTop: spacing.s },

    dateNavRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.m,
    },
    dateNavBtn: {
        width: 44,
        height: 44,
        borderRadius: radius.pill,
        backgroundColor: colors.surfaceAlt,
        alignItems: 'center',
        justifyContent: 'center',
    },
    dateLabelWrap: {
        flex: 1,
        alignItems: 'center',
    },

    statusPill: {
        marginTop: spacing.m,
        paddingHorizontal: spacing.m,
        paddingVertical: spacing.s,
        borderRadius: radius.pill,
    },

    input: {
        backgroundColor: colors.surfaceAlt,
        color: colors.text,
        borderRadius: radius.m,
        padding: spacing.m,
        borderWidth: 1,
        borderColor: colors.border,
        marginTop: spacing.xs,
        minHeight: 64,
        textAlignVertical: 'top',
        fontSize: 16,
    },

    logRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.m },
    logChip: {
        paddingHorizontal: spacing.s,
        paddingVertical: spacing.xxs,
        borderRadius: radius.pill,
    },
});

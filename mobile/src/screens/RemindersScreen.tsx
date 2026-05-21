import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Platform, Pressable, RefreshControl, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import Card from '../components/Card';
import Chip from '../components/Chip';
import EmptyState from '../components/EmptyState';
import PrimaryButton from '../components/PrimaryButton';
import SectionHeader from '../components/SectionHeader';
import { habitsService, Habit } from '../services/api';
import { registerForPush, remindersService } from '../services/notifications';
import { getLocale, t } from '../services/i18n';
import { colors, radius, spacing, typography } from '../theme';

const WEEKDAYS = [
    { id: '1', label: 'Mo', tr: 'Pt' },
    { id: '2', label: 'Tu', tr: 'Sa' },
    { id: '3', label: 'We', tr: 'Ça' },
    { id: '4', label: 'Th', tr: 'Pe' },
    { id: '5', label: 'Fr', tr: 'Cu' },
    { id: '6', label: 'Sa', tr: 'Ct' },
    { id: '7', label: 'Su', tr: 'Pz' },
];

export default function RemindersScreen({ navigation }: any) {
    const [reminders, setReminders] = useState<Awaited<ReturnType<typeof remindersService.list>>>([]);
    const [refreshing, setRefreshing] = useState(false);
    const [habits, setHabits] = useState<Habit[]>([]);
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);

    const [time, setTime] = useState('20:00');
    const [habitId, setHabitId] = useState<string | undefined>();
    const [days, setDays] = useState<Set<string>>(new Set(WEEKDAYS.map((d) => d.id)));
    const [message, setMessage] = useState('');
    const tr = getLocale() === 'tr';

    const load = useCallback(async () => {
        const [r, h] = await Promise.all([remindersService.list(), habitsService.list()]);
        setReminders(r);
        setHabits(h);
        setLoading(false);
    }, []);

    useFocusEffect(
        useCallback(() => {
            setLoading(true);
            load().catch(() => setLoading(false));
        }, [load]),
    );

    useEffect(() => {
        // Best-effort register the push token whenever this screen first appears.
        registerForPush().catch(() => undefined);
    }, []);

    const toggleDay = (id: string) => {
        setDays((prev) => {
            const next = new Set(prev);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
        });
    };

    const submit = async () => {
        if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) {
            Alert.alert('Time format', 'Use 24-hour HH:mm, e.g. 07:30 or 20:00.');
            return;
        }
        if (days.size === 0) {
            Alert.alert(tr ? 'En az bir gün seç' : 'Pick at least one day');
            return;
        }
        setSubmitting(true);
        try {
            await remindersService.create({
                time,
                habitId,
                weekdays: [...days].sort().join(','),
                message: message.trim() || undefined,
            });
            setMessage('');
            await load();
        } catch (err: any) {
            Alert.alert('Error', err?.response?.data?.message ?? 'Failed to save reminder.');
        } finally {
            setSubmitting(false);
        }
    };

    const remove = async (id: string) => {
        await remindersService.remove(id);
        await load();
    };

    const testPush = async () => {
        const token = await registerForPush();
        if (!token) {
            Alert.alert(
                tr ? 'Push kullanılamıyor' : 'Push not available',
                Platform.OS === 'web'
                    ? (tr ? 'Push bildirimler fiziksel cihaz gerektirir.' : 'Push notifications need a physical iOS or Android device.')
                    : (tr ? 'İzin reddedildi ya da simülatörde çalışıyorsun.' : 'Permission denied or running in a simulator.'),
            );
            return;
        }
        const res = await remindersService.sendTestPush();
        Alert.alert(tr ? 'Test gönderildi' : 'Test sent', `${tr ? 'Sunucu' : 'Server dispatched'} ${res.sent} ${tr ? 'mesaj iletti' : 'message(s)'}.`);
    };

    if (loading) {
        return (
            <View style={styles.center}>
                <ActivityIndicator color={colors.primary} />
            </View>
        );
    }

    return (
        <SafeAreaView style={styles.safe} edges={['bottom']}>
            <FlatList
                data={reminders}
                keyExtractor={(r) => r.id}
                contentContainerStyle={styles.content}
                ItemSeparatorComponent={() => <View style={{ height: spacing.s }} />}
                refreshControl={
                    <RefreshControl
                        refreshing={refreshing}
                        tintColor={colors.primary}
                        onRefresh={async () => {
                            setRefreshing(true);
                            try { await load(); } finally { setRefreshing(false); }
                        }}
                    />
                }
                ListHeaderComponent={
                    <View style={{ gap: spacing.m }}>
                        <Card tone="accent">
                            <Text style={typography.overline}>{tr ? 'YENİ' : 'NEW'}</Text>
                            <Text style={[typography.h2, { marginTop: spacing.xxs }]}>{t('reminders.newTitle')}</Text>

                            <Text style={[typography.label, { marginTop: spacing.m }]}>{t('reminders.timeLabel')}</Text>
                            <TextInput
                                style={styles.timeInput}
                                value={time}
                                onChangeText={setTime}
                                placeholder="20:00"
                                placeholderTextColor={colors.textMuted}
                                keyboardType="numbers-and-punctuation"
                                maxLength={5}
                                accessibilityLabel={t('reminders.timeLabel')}
                            />

                            <Text style={[typography.label, { marginTop: spacing.m }]}>{t('reminders.daysLabel')}</Text>
                            <View style={styles.chipRow}>
                                {WEEKDAYS.map((d) => (
                                    <Chip
                                        key={d.id}
                                        label={tr ? d.tr : d.label}
                                        selected={days.has(d.id)}
                                        onPress={() => toggleDay(d.id)}
                                        role="button"
                                    />
                                ))}
                            </View>

                            <Text style={[typography.label, { marginTop: spacing.m }]}>{t('reminders.habitLabel')}</Text>
                            <View style={styles.chipRow}>
                                <Chip
                                    label={t('reminders.any')}
                                    selected={!habitId}
                                    onPress={() => setHabitId(undefined)}
                                />
                                {habits.map((h) => (
                                    <Chip
                                        key={h.id}
                                        label={h.title}
                                        selected={habitId === h.id}
                                        onPress={() => setHabitId(h.id)}
                                    />
                                ))}
                            </View>

                            <Text style={[typography.label, { marginTop: spacing.m }]}>{t('reminders.messageLabel')}</Text>
                            <TextInput
                                style={styles.input}
                                value={message}
                                onChangeText={setMessage}
                                placeholder={tr ? 'örn. Akşam okuma zamanı.' : 'e.g. Time for your evening read.'}
                                placeholderTextColor={colors.textMuted}
                                accessibilityLabel={t('reminders.messageLabel')}
                            />

                            <PrimaryButton
                                title={t('reminders.save')}
                                icon="🔔"
                                tone="primary"
                                size="lg"
                                onPress={submit}
                                loading={submitting}
                                style={{ marginTop: spacing.m }}
                            />
                        </Card>

                        <View style={styles.actionRow}>
                            <PrimaryButton
                                title={t('reminders.test')}
                                icon="🧪"
                                tone="tonal"
                                onPress={testPush}
                                style={{ flex: 1 }}
                            />
                            <PrimaryButton
                                title={tr ? 'Geçmiş' : 'History'}
                                icon="📜"
                                tone="ghost"
                                onPress={() => navigation.navigate('NotificationFeed')}
                                style={{ flex: 1 }}
                            />
                        </View>

                        <SectionHeader
                            overline={tr ? 'AKTİF' : 'ACTIVE'}
                            title={t('reminders.active')}
                        />
                    </View>
                }
                renderItem={({ item }) => {
                    const dayLabels = item.weekdays.split(',').map((d) => WEEKDAYS[Number(d) - 1])
                        .map((w) => tr ? w.tr : w.label).join(' ');
                    return (
                        <Card>
                            <View style={styles.rowBetween}>
                                <View style={{ flex: 1 }}>
                                    <Text style={typography.h3}>{item.time}</Text>
                                    <Text style={[typography.caption, { marginTop: spacing.xxs }]}>{dayLabels}</Text>
                                </View>
                                <Pressable
                                    onPress={() => remove(item.id)}
                                    accessibilityRole="button"
                                    accessibilityLabel={tr ? 'Sil' : 'Remove'}
                                    hitSlop={8}
                                    style={styles.removeBtn}
                                >
                                    <Text style={[typography.label, { color: colors.error }]}>
                                        {tr ? 'Sil' : 'Remove'}
                                    </Text>
                                </Pressable>
                            </View>
                            {item.message ? (
                                <Text style={[typography.body, { marginTop: spacing.s }]}>{item.message}</Text>
                            ) : null}
                        </Card>
                    );
                }}
                ListEmptyComponent={
                    <EmptyState
                        icon="🔔"
                        title={t('empty.remindersTitle')}
                        body={t('empty.remindersBody')}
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

    actionRow: { flexDirection: 'row', gap: spacing.s },
    chipRow: { flexDirection: 'row', gap: spacing.s, flexWrap: 'wrap', marginTop: spacing.xs },
    rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },

    input: {
        backgroundColor: colors.surfaceAlt,
        color: colors.text,
        borderRadius: radius.m,
        padding: spacing.m,
        borderWidth: 1,
        borderColor: colors.border,
        marginTop: spacing.xs,
        fontSize: 16,
    },
    timeInput: {
        backgroundColor: colors.surfaceAlt,
        color: colors.text,
        borderRadius: radius.m,
        padding: spacing.m,
        borderWidth: 1,
        borderColor: colors.border,
        marginTop: spacing.xs,
        fontSize: 18,
        textAlign: 'center',
        letterSpacing: 2,
        fontWeight: '600',
    },
    removeBtn: {
        paddingHorizontal: spacing.s,
        paddingVertical: spacing.xs,
        borderRadius: radius.s,
        backgroundColor: colors.errorSoft,
    },
});

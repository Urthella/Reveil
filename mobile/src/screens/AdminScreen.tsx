import React, { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Card from '../components/Card';
import EmptyState from '../components/EmptyState';
import PrimaryButton from '../components/PrimaryButton';
import { adminService, ErrorLogRow, PlatformInsights } from '../services/api';
import { prefs } from '../services/preferences';
import { showToast } from '../services/toast';
import { getLocale } from '../services/i18n';
import { colors, radius, spacing, typography } from '../theme';

type Tab = 'insights' | 'errors';

/** Operator dashboard: platform-wide health insights + recent 5xx errors.
 * Gated by an admin token (X-Admin-Token header). Demo mode includes the
 * default token "demo-admin" — set ADMIN_TOKEN on the backend in production. */
export default function AdminScreen() {
    const [token, setToken] = useState('');
    const [tab, setTab] = useState<Tab>('insights');
    const [insights, setInsights] = useState<PlatformInsights | null>(null);
    const [errors, setErrors] = useState<ErrorLogRow[]>([]);
    const [loading, setLoading] = useState(false);
    const [refreshing, setRefreshing] = useState(false);
    const [unlocked, setUnlocked] = useState(false);
    const tr = getLocale() === 'tr';

    useEffect(() => {
        prefs.getAdminToken().then((t) => {
            if (t) {
                setToken(t);
                setUnlocked(true);
                load(t);
            }
        });
    }, []);

    const load = async (tk: string) => {
        setLoading(true);
        try {
            const [ins, errs] = await Promise.all([
                adminService.insights(tk).catch(() => null),
                adminService.errors(tk, 50).catch(() => [] as ErrorLogRow[]),
            ]);
            if (ins) setInsights(ins);
            setErrors(errs);
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    const submitToken = async () => {
        const t = token.trim();
        if (!t) return;
        try {
            // Probe insights to verify the token works before persisting it.
            await adminService.insights(t);
            await prefs.setAdminToken(t);
            setUnlocked(true);
            showToast(tr ? '🔓 Admin paneli açıldı' : '🔓 Admin panel unlocked', 'success');
            load(t);
        } catch (err: any) {
            const status = err?.response?.status ?? 0;
            showToast(
                status === 403
                    ? (tr ? 'Geçersiz token' : 'Invalid token')
                    : (tr ? 'Bağlanılamadı' : 'Could not reach server'),
                'warning',
            );
        }
    };

    const signOutAdmin = async () => {
        await prefs.setAdminToken('');
        setUnlocked(false);
        setToken('');
        setInsights(null);
        setErrors([]);
    };

    if (!unlocked) {
        return (
            <SafeAreaView style={styles.safe} edges={['bottom']}>
                <View style={styles.lockContent}>
                    <Card tone="accent" elevation="md">
                        <Text style={typography.overline}>{tr ? 'YÖNETİCİ' : 'ADMIN'}</Text>
                        <Text style={[typography.h2, { marginTop: spacing.xxs }]}>
                            🔐 {tr ? 'Yönetici girişi' : 'Admin login'}
                        </Text>
                        <Text style={[typography.caption, { marginTop: spacing.s }]}>
                            {tr
                                ? 'Bu panel platform-genelinde sağlık + son hataları gösterir. Backend env\'inde tanımlı X-Admin-Token gerekir.'
                                : 'This panel shows platform-wide insights + recent errors. Requires the X-Admin-Token defined in backend env.'}
                        </Text>
                        <TextInput
                            value={token}
                            onChangeText={setToken}
                            placeholder="X-Admin-Token"
                            placeholderTextColor={colors.textMuted}
                            autoCapitalize="none"
                            autoCorrect={false}
                            secureTextEntry
                            accessibilityLabel={tr ? 'Yönetici token' : 'Admin token'}
                            style={styles.input}
                        />
                        <PrimaryButton
                            title={tr ? 'Aç' : 'Unlock'}
                            icon="🔓"
                            tone="primary"
                            size="lg"
                            onPress={submitToken}
                            style={{ marginTop: spacing.m }}
                        />
                    </Card>
                </View>
            </SafeAreaView>
        );
    }

    return (
        <SafeAreaView style={styles.safe} edges={['bottom']}>
            <View style={styles.tabRow}>
                <TabBtn label={tr ? 'İçgörüler' : 'Insights'} active={tab === 'insights'} onPress={() => setTab('insights')} />
                <TabBtn label={tr ? 'Hatalar' : 'Errors'} active={tab === 'errors'} onPress={() => setTab('errors')} />
                <Pressable
                    onPress={signOutAdmin}
                    accessibilityRole="button"
                    accessibilityLabel={tr ? 'Çıkış' : 'Sign out'}
                    style={styles.signOutBtn}
                    hitSlop={8}
                >
                    <Text style={[typography.label, { color: colors.error }]}>{tr ? 'Çıkış' : 'Sign out'}</Text>
                </Pressable>
            </View>

            {loading && !refreshing ? (
                <ActivityIndicator color={colors.primary} style={{ marginTop: spacing.xl }} />
            ) : tab === 'insights' ? (
                <FlatList
                    data={insights ? [insights] : []}
                    keyExtractor={() => 'insights'}
                    contentContainerStyle={styles.content}
                    refreshControl={
                        <RefreshControl
                            refreshing={refreshing}
                            tintColor={colors.primary}
                            onRefresh={async () => { setRefreshing(true); await load(token); }}
                        />
                    }
                    ListEmptyComponent={
                        <EmptyState
                            icon="📊"
                            title={tr ? 'İçgörü yok' : 'No insights'}
                            body={tr ? 'Henüz veri yok.' : 'No data yet.'}
                        />
                    }
                    renderItem={({ item: i }) => (
                        <View style={{ gap: spacing.m }}>
                            <InsightCard title={tr ? 'Toplamlar' : 'Totals'} overline={tr ? 'BÜYÜME' : 'GROWTH'}>
                                <KvRow label={tr ? 'Kullanıcı' : 'Users'}  value={String(i.totals.users)} />
                                <KvRow label={tr ? 'Alışkanlık' : 'Habits'} value={String(i.totals.habits)} />
                                <KvRow label={tr ? 'Log' : 'Logs'}          value={String(i.totals.logs)} />
                                <KvRow label="Feedback"                     value={String(i.totals.feedback)} />
                            </InsightCard>

                            <InsightCard title={tr ? '7-günlük aktivite' : '7-day activity'} overline={tr ? 'AKTİVİTE' : 'ACTIVITY'}>
                                <KvRow label={tr ? 'Loglar' : 'Logs'}                value={String(i.activity.logsLast7d)} />
                                <KvRow label={tr ? 'Aktif kullanıcılar' : 'Active users'} value={String(i.activity.activeUsersLast7d)} />
                                <KvRow label={tr ? '30g log' : '30d logs'}           value={String(i.activity.logsLast30d)} />
                            </InsightCard>

                            <InsightCard title={tr ? 'AI kalitesi' : 'AI quality'} overline={tr ? 'KALİTE' : 'QUALITY'}>
                                <KvRow label={tr ? 'Puanlanmış' : 'Rated'}         value={String(i.aiQuality.ratedFeedback)} />
                                <KvRow label="👍 Up"                                value={String(i.aiQuality.thumbsUp)} />
                                <KvRow label="👎 Down"                              value={String(i.aiQuality.thumbsDown)} tone="danger" />
                                <KvRow label={tr ? 'Olumsuz oran' : 'Down ratio'}  value={`${Math.round(i.aiQuality.thumbsDownRatio * 100)}%`} />
                                <KvRow label="OpenAI"                               value={String(i.aiQuality.sourceBreakdown.openai)} />
                                <KvRow label={tr ? 'Kural-tabanlı' : 'Rule-based'}  value={String(i.aiQuality.sourceBreakdown.rule)} />
                            </InsightCard>

                            <InsightCard title={tr ? 'Bildirimler (7g)' : 'Notifications (7d)'} overline={tr ? 'BİLDİRİM' : 'PUSH'}>
                                <KvRow label={tr ? 'Gösterilen' : 'Shown'}  value={String(i.notifications.shownLast7d)} />
                                <KvRow label={tr ? 'Tıklanan' : 'Taps'}     value={String(i.notifications.tapsLast7d)} />
                                <KvRow label={tr ? 'CTR' : 'CTR'}           value={`${Math.round(i.notifications.tapThroughRate * 100)}%`} />
                            </InsightCard>

                            <InsightCard title={tr ? 'Kategori dağılımı' : 'Category breakdown'} overline={tr ? 'DAĞILIM' : 'BREAKDOWN'}>
                                {Object.entries(i.categoryBreakdown).map(([k, v]) => (
                                    <KvRow key={k} label={k} value={String(v)} />
                                ))}
                            </InsightCard>

                            <Text style={[typography.micro, { textAlign: 'center', marginTop: spacing.s }]}>
                                {tr ? 'ÜRETİLDİ:' : 'GENERATED:'} {new Date(i.generatedAt).toLocaleString()}
                            </Text>
                        </View>
                    )}
                />
            ) : (
                <FlatList
                    data={errors}
                    keyExtractor={(e) => e.id}
                    contentContainerStyle={styles.content}
                    ItemSeparatorComponent={() => <View style={{ height: spacing.s }} />}
                    refreshControl={
                        <RefreshControl
                            refreshing={refreshing}
                            tintColor={colors.primary}
                            onRefresh={async () => { setRefreshing(true); await load(token); }}
                        />
                    }
                    ListEmptyComponent={
                        <EmptyState
                            icon="✨"
                            title={tr ? 'Hiç 5xx hatası yok' : 'No 5xx errors'}
                            body={tr ? 'Backend bugünlerde temiz koşuyor.' : 'Backend has been running clean.'}
                        />
                    }
                    renderItem={({ item }) => (
                        <Card style={{ borderLeftWidth: 4, borderLeftColor: item.statusCode >= 500 ? colors.error : colors.warning }}>
                            <View style={styles.errHeader}>
                                <View style={[styles.statusChip, item.statusCode >= 500 ? styles.statusChipError : styles.statusChipWarn]}>
                                    <Text style={[typography.micro, { color: item.statusCode >= 500 ? colors.error : colors.warning, fontWeight: '700' }]}>
                                        {item.statusCode} · {item.method}
                                    </Text>
                                </View>
                                <Text style={typography.micro}>
                                    {new Date(item.occurredAt).toLocaleString()}
                                </Text>
                            </View>
                            <Text style={[typography.bodyStrong, { marginTop: spacing.xs }]}>{item.path}</Text>
                            <Text style={[typography.body, { marginTop: spacing.xs }]} numberOfLines={3}>
                                {item.message}
                            </Text>
                            {item.userId ? (
                                <Text style={[typography.micro, { marginTop: spacing.xs }]}>
                                    user: {item.userId.slice(0, 12)}…
                                </Text>
                            ) : null}
                        </Card>
                    )}
                />
            )}
        </SafeAreaView>
    );
}

function InsightCard({ title, overline, children }: { title: string; overline: string; children: React.ReactNode }) {
    return (
        <Card>
            <Text style={typography.overline}>{overline}</Text>
            <Text style={[typography.h3, { marginTop: spacing.xxs, marginBottom: spacing.s }]}>{title}</Text>
            {children}
        </Card>
    );
}

function TabBtn({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
    return (
        <Pressable
            onPress={onPress}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            accessibilityLabel={label}
            style={[styles.tab, active ? styles.tabActive : null]}
        >
            <Text style={[typography.label, { color: active ? colors.primary : colors.textSecondary }]}>{label}</Text>
        </Pressable>
    );
}

function KvRow({ label, value, tone }: { label: string; value: string; tone?: 'danger' }) {
    return (
        <View style={styles.kvRow}>
            <Text style={typography.caption}>{label}</Text>
            <Text style={[typography.bodyStrong, tone === 'danger' ? { color: colors.error } : null]}>{value}</Text>
        </View>
    );
}

const styles = StyleSheet.create({
    safe: { flex: 1, backgroundColor: colors.background },
    content: { padding: spacing.l, gap: spacing.m, paddingBottom: spacing.xxl },
    lockContent: { flex: 1, padding: spacing.l, justifyContent: 'center' },

    input: {
        backgroundColor: colors.surface,
        color: colors.text,
        borderRadius: radius.m,
        padding: spacing.m,
        borderWidth: 1,
        borderColor: colors.border,
        marginTop: spacing.m,
        fontSize: 16,
    },

    tabRow: {
        flexDirection: 'row',
        padding: spacing.m,
        gap: spacing.s,
        alignItems: 'center',
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: colors.border,
    },
    tab: {
        paddingVertical: spacing.s,
        paddingHorizontal: spacing.m,
        borderRadius: radius.pill,
        borderWidth: 1,
        borderColor: colors.border,
        backgroundColor: colors.surface,
    },
    tabActive: {
        backgroundColor: colors.primarySoft,
        borderColor: colors.primary,
    },
    signOutBtn: { marginLeft: 'auto', paddingHorizontal: spacing.s, paddingVertical: spacing.xs },

    kvRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: spacing.xs },

    errHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.s, flexWrap: 'wrap' },
    statusChip: {
        paddingHorizontal: spacing.s,
        paddingVertical: spacing.xxs,
        borderRadius: radius.pill,
    },
    statusChipError: { backgroundColor: colors.errorSoft },
    statusChipWarn:  { backgroundColor: colors.warningSoft },
});

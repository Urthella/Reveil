import React, { useEffect, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Card from '../components/Card';
import Chip from '../components/Chip';
import PrimaryButton from '../components/PrimaryButton';
import Toggle from '../components/Toggle';
import XpBar from '../components/XpBar';
import { useAuth } from '../services/auth';
import { experiments } from '../services/experiments';
import { authService, dashboardService, LevelInfo } from '../services/api';
import { getLocale, setLocale, subscribeLocale, t } from '../services/i18n';
import { prefs } from '../services/preferences';
import { showToast } from '../services/toast';
import { setDensity, useDensity } from '../services/density';
import { setThemePreference, useThemePreference, ThemePreference } from '../services/theme';
import { PreferredTone } from '../services/preferences';
import { colors, radius, spacing, typography } from '../theme';

interface ProfileData {
    email?: string;
    displayName?: string;
    quietHoursStart?: string | null;
    quietHoursEnd?: string | null;
    digestEnabled?: boolean;
}

export default function ProfileScreen({ navigation }: any) {
    const { user, signOutUser, mock } = useAuth();
    const [locale, setLocaleState] = useState(getLocale());
    const [profile, setProfile] = useState<ProfileData | null>(null);
    const [quietStart, setQuietStart] = useState('');
    const [quietEnd, setQuietEnd] = useState('');
    const [savingQuiet, setSavingQuiet] = useState(false);
    const [digestEnabled, setDigestEnabled] = useState(true);
    const [levelInfo, setLevelInfo] = useState<LevelInfo | null>(null);
    const tr = locale === 'tr';

    useEffect(() => subscribeLocale(setLocaleState), []);

    useEffect(() => {
        authService.me().then((p) => {
            setProfile(p);
            setQuietStart(p?.quietHoursStart ?? '');
            setQuietEnd(p?.quietHoursEnd ?? '');
            setDigestEnabled(p?.digestEnabled !== false);
        }).catch(() => undefined);
        dashboardService.get().then((d) => setLevelInfo(d.progress)).catch(() => undefined);
    }, []);

    const toggleDigest = async (next: boolean) => {
        setDigestEnabled(next); // optimistic
        try {
            await authService.updatePreferences({ digestEnabled: next });
        } catch {
            setDigestEnabled(!next);
            Alert.alert(t('common.error'), 'Could not save preference.');
        }
    };

    const onExportCsv = async () => {
        try {
            const csv = await authService.exportCsv();
            let Sharing: any = null;
            let FileSystem: any = null;
            try {
                Sharing = require('expo-sharing');
                try { FileSystem = require('expo-file-system/legacy'); }
                catch { FileSystem = require('expo-file-system'); }
            } catch { /* sharing not available */ }

            if (FileSystem && Sharing && (await Sharing.isAvailableAsync())) {
                const path = `${FileSystem.cacheDirectory}reveil-logs-${Date.now()}.csv`;
                await FileSystem.writeAsStringAsync(path, csv, { encoding: FileSystem.EncodingType?.UTF8 ?? 'utf8' });
                await Sharing.shareAsync(path, { mimeType: 'text/csv', dialogTitle: 'Export your Reveil logs' });
                return;
            }
            Alert.alert('CSV ready', csv.slice(0, 240) + '…');
        } catch (err: any) {
            Alert.alert(t('common.error'), err?.response?.data?.message ?? 'Export failed.');
        }
    };

    const saveQuietHours = async () => {
        const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
        const start = quietStart.trim();
        const end = quietEnd.trim();
        if (start && !HHMM.test(start)) {
            Alert.alert(t('common.error'), 'Start must be HH:mm (e.g. 22:00).');
            return;
        }
        if (end && !HHMM.test(end)) {
            Alert.alert(t('common.error'), 'End must be HH:mm (e.g. 07:00).');
            return;
        }
        setSavingQuiet(true);
        try {
            await authService.updatePreferences({
                quietHoursStart: start || null,
                quietHoursEnd: end || null,
            });
            Alert.alert('Saved', 'Quiet hours updated.');
        } catch (err: any) {
            Alert.alert(t('common.error'), err?.response?.data?.message ?? 'Failed to save.');
        } finally {
            setSavingQuiet(false);
        }
    };

    const onSignOut = async () => {
        await signOutUser();
        navigation.replace('Login');
    };

    const onDelete = () => {
        Alert.alert(
            t('profile.deleteAccount'),
            t('profile.deleteBody'),
            [
                { text: t('common.cancel'), style: 'cancel' },
                {
                    text: t('common.confirm'),
                    style: 'destructive',
                    onPress: async () => {
                        try { await authService.deleteMe(); } catch {
                            // ignore — fall through to local cleanup so the user can always escape
                        }
                        if (user) await experiments.clear(user.uid);
                        await prefs.setOnboarded(false);
                        await signOutUser();
                        navigation.replace('Onboarding');
                    },
                },
            ],
        );
    };

    const onExport = async () => {
        try {
            const { data, serverIncluded } = await experiments.withExport(user?.uid ?? '', authService.exportData);
            // Told after the share sheet closes, so the notice isn't hidden behind it.
            const noteMissingServerData = () => { if (!serverIncluded) showToast(t('experiments.exportNoServer'), 'warning'); };
            const json = JSON.stringify(data, null, 2);

            // Lazy-import the Expo modules so this screen still renders in test
            // environments where the native modules are unavailable.
            let Sharing: any = null;
            let FileSystem: any = null;
            try {
                Sharing = require('expo-sharing');
                // expo-file-system v55+ keeps the cacheDirectory API under /legacy.
                try { FileSystem = require('expo-file-system/legacy'); }
                catch { FileSystem = require('expo-file-system'); }
            } catch { /* sharing not available */ }

            if (FileSystem && Sharing && (await Sharing.isAvailableAsync())) {
                const path = `${FileSystem.cacheDirectory}reveil-export-${Date.now()}.json`;
                await FileSystem.writeAsStringAsync(path, json, {
                    encoding: FileSystem.EncodingType?.UTF8 ?? 'utf8',
                });
                await Sharing.shareAsync(path, {
                    mimeType: 'application/json',
                    dialogTitle: 'Export your Reveil data',
                });
                return noteMissingServerData();
            }
            Alert.alert('Export ready', json.slice(0, 240) + '…');
            noteMissingServerData();
        } catch (err: any) {
            Alert.alert(t('common.error'), err?.response?.data?.message ?? 'Export failed.');
        }
    };

    return (
        <SafeAreaView style={styles.safe} edges={['bottom']}>
            <ScrollView contentContainerStyle={styles.content}>
                {/* Identity hero */}
                <Card tone="accent" elevation="md">
                    <Text style={typography.overline}>{tr ? 'HESAP' : 'ACCOUNT'}</Text>
                    <Text style={[typography.h1, { marginTop: spacing.xxs }]}>
                        {profile?.displayName ?? user?.email ?? '—'}
                    </Text>
                    {profile?.email || user?.email ? (
                        <Text style={[typography.caption, { marginTop: spacing.xxs }]}>
                            {profile?.email ?? user?.email}
                        </Text>
                    ) : null}
                    {mock ? (
                        <View style={styles.mockBadge}>
                            <Text style={styles.mockBadgeText}>
                                {tr ? '⚠ Demo mod · Firebase yapılandırılmadı' : '⚠ Mock auth — no Firebase project configured'}
                            </Text>
                        </View>
                    ) : null}
                    {levelInfo ? (
                        <View style={{ marginTop: spacing.m, paddingTop: spacing.m, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.borderSubtle }}>
                            <XpBar progress={levelInfo} />
                        </View>
                    ) : null}
                </Card>

                {/* Language */}
                <SettingsCard
                    overline={tr ? 'TERCİHLER' : 'PREFERENCES'}
                    title={t('profile.language')}
                >
                    <View style={styles.chipRow}>
                        <Chip
                            label="English"
                            icon="🇬🇧"
                            selected={locale === 'en'}
                            onPress={async () => {
                                await setLocale('en');
                                authService.updatePreferences({ locale: 'en' }).catch(() => undefined);
                            }}
                        />
                        <Chip
                            label="Türkçe"
                            icon="🇹🇷"
                            selected={locale === 'tr'}
                            onPress={async () => {
                                await setLocale('tr');
                                authService.updatePreferences({ locale: 'tr' }).catch(() => undefined);
                            }}
                        />
                    </View>
                </SettingsCard>

                {/* Theme */}
                <SettingsCard title={t('profile.theme')}>
                    <ThemeSwitcher />
                </SettingsCard>

                {/* Density */}
                <SettingsCard
                    title={tr ? 'Kompakt mod' : 'Compact mode'}
                    subtitle={tr ? 'Daha sıkı yerleşim — kart aralıkları azalır.' : 'Tighter layout — reduces card spacing.'}
                    trailing={<DensitySwitch />}
                />

                {/* AI tone */}
                <SettingsCard
                    title={tr ? 'AI ton tercihi' : 'AI tone preference'}
                    subtitle={tr ? 'AI geri bildirim ekranı bu varsayılan tonu yükler.' : 'The AI feedback screen loads this default tone.'}
                >
                    <TonePicker />
                </SettingsCard>

                {/* Quiet hours */}
                <SettingsCard
                    overline={tr ? 'BİLDİRİMLER' : 'NOTIFICATIONS'}
                    title={tr ? 'Sessiz saatler' : 'Quiet hours'}
                    subtitle={tr
                        ? 'Bu aralıkta hatırlatma push\'ı gönderilmez. HH:mm formatında.'
                        : 'No reminder pushes will be sent during this window. HH:mm.'}
                >
                    <View style={[styles.row, { marginTop: spacing.s }]}>
                        <TimeInput value={quietStart} onChange={setQuietStart} placeholder="22:00" label={tr ? 'Sessiz başlangıç' : 'Quiet hours start'} />
                        <Text style={[typography.caption, { alignSelf: 'center' }]}>→</Text>
                        <TimeInput value={quietEnd} onChange={setQuietEnd} placeholder="07:00" label={tr ? 'Sessiz bitiş' : 'Quiet hours end'} />
                    </View>
                    <PrimaryButton
                        title={t('common.save')}
                        tone="success"
                        size="md"
                        onPress={saveQuietHours}
                        loading={savingQuiet}
                        style={{ marginTop: spacing.m }}
                    />
                </SettingsCard>

                {/* Notifications */}
                <SettingsCard title={t('profile.notifications')}>
                    <View style={styles.toggleRow}>
                        <View style={{ flex: 1 }}>
                            <Text style={typography.bodyStrong}>
                                {tr ? 'Haftalık özet' : 'Weekly digest'}
                            </Text>
                            <Text style={typography.caption}>
                                {tr ? 'Pazar akşamı bir özet bildirimi al.' : 'Receive a Sunday-evening summary push.'}
                            </Text>
                        </View>
                        <Toggle
                            value={digestEnabled}
                            onChange={toggleDigest}
                            accessibilityLabel="Weekly digest"
                        />
                    </View>
                    <PrimaryButton
                        title={tr ? 'Hatırlatmaları aç' : 'Open reminders'}
                        icon="🔔"
                        tone="tonal"
                        size="md"
                        onPress={() => navigation.navigate('Reminders')}
                        style={{ marginTop: spacing.m }}
                    />
                </SettingsCard>

                {/* Data export */}
                <SettingsCard
                    overline={tr ? 'VERİ' : 'DATA'}
                    title={tr ? 'Veri dışa aktarımı' : 'Data export'}
                    subtitle={tr ? 'Tüm verini JSON ya da CSV olarak indir.' : 'Download all of your data as JSON or CSV.'}
                >
                    <View style={[styles.row, { marginTop: spacing.s }]}>
                        <PrimaryButton title="JSON" icon="{ }" tone="tonal" onPress={onExport} style={{ flex: 1 }} />
                        <PrimaryButton title="CSV"  icon="📊" tone="tonal" onPress={onExportCsv} style={{ flex: 1 }} />
                    </View>
                </SettingsCard>

                {/* About */}
                <SettingsCard
                    overline={tr ? 'BİLGİ' : 'INFO'}
                    title={t('profile.about')}
                    subtitle="Reveil 1.0.0 · Konya Food and Agriculture University · COMP4901"
                >
                    <View style={[styles.row, { marginTop: spacing.s }]}>
                        <PrimaryButton
                            title={tr ? 'Gizlilik' : 'Privacy'}
                            icon="🛡"
                            tone="ghost"
                            size="md"
                            onPress={() => navigation.navigate('Privacy')}
                            style={{ flex: 1 }}
                        />
                        <PrimaryButton
                            title={tr ? 'Yönetici' : 'Admin'}
                            icon="🔐"
                            tone="ghost"
                            size="md"
                            onPress={() => navigation.navigate('Admin')}
                            accessibilityHint={tr ? 'Platform içgörüleri ve hata günlüğü' : 'Platform insights and error log'}
                            style={{ flex: 1 }}
                        />
                    </View>
                </SettingsCard>

                {/* Account actions */}
                <View style={{ gap: spacing.s, marginTop: spacing.s }}>
                    <PrimaryButton title={t('profile.signOut')} tone="primary" size="lg" onPress={onSignOut} />
                    <PrimaryButton title={t('profile.deleteAccount')} tone="danger" size="md" onPress={onDelete} />
                </View>
            </ScrollView>
        </SafeAreaView>
    );
}

/** Tiny wrapper that pairs SectionHeader-style top with a Card body.
 * `trailing` puts a right-aligned control next to the title row (used by
 * the compact-mode toggle so we don't waste a full card body). */
interface SettingsCardProps {
    title: string;
    overline?: string;
    subtitle?: string;
    trailing?: React.ReactNode;
    children?: React.ReactNode;
}
function SettingsCard({ title, overline, subtitle, trailing, children }: SettingsCardProps) {
    return (
        <Card>
            <View style={styles.settingsHead}>
                <View style={{ flex: 1 }}>
                    {overline ? <Text style={typography.overline}>{overline}</Text> : null}
                    <Text style={typography.h3}>{title}</Text>
                    {subtitle ? <Text style={[typography.caption, { marginTop: spacing.xxs }]}>{subtitle}</Text> : null}
                </View>
                {trailing}
            </View>
            {children ? <View style={{ marginTop: spacing.s }}>{children}</View> : null}
        </Card>
    );
}

function TimeInput({ value, onChange, placeholder, label }: { value: string; onChange: (s: string) => void; placeholder: string; label: string }) {
    return (
        <TextInput
            style={styles.input}
            value={value}
            onChangeText={onChange}
            placeholder={placeholder}
            placeholderTextColor={colors.textMuted}
            keyboardType="numbers-and-punctuation"
            maxLength={5}
            accessibilityLabel={label}
        />
    );
}

function DensitySwitch() {
    const density = useDensity();
    return (
        <Toggle
            value={density === 'compact'}
            onChange={(next) => setDensity(next ? 'compact' : 'comfortable')}
            accessibilityLabel="Compact mode"
        />
    );
}

function TonePicker() {
    const [tone, setTone] = useState<PreferredTone>('coach');
    const tr = getLocale() === 'tr';
    useEffect(() => {
        prefs.getPreferredTone().then((t) => {
            if (t) setTone(t);
        });
    }, []);
    const TONES: { key: PreferredTone; icon: string; en: string; tr: string }[] = [
        { key: 'coach',   icon: '🎯', en: 'Coach',   tr: 'Koç' },
        { key: 'gentle',  icon: '🌸', en: 'Gentle',  tr: 'Yumuşak' },
        { key: 'firm',    icon: '⚡', en: 'Firm',    tr: 'Net' },
        { key: 'playful', icon: '🎈', en: 'Playful', tr: 'Eğlenceli' },
    ];
    const onSelect = async (next: PreferredTone) => {
        setTone(next);
        await prefs.setPreferredTone(next);
    };
    return (
        <View style={styles.chipRow}>
            {TONES.map((tn) => (
                <Chip
                    key={tn.key}
                    label={tr ? tn.tr : tn.en}
                    icon={tn.icon}
                    selected={tone === tn.key}
                    onPress={() => onSelect(tn.key)}
                />
            ))}
        </View>
    );
}

function ThemeSwitcher() {
    const [pref] = useThemePreference();
    const options: { key: ThemePreference; icon: string; labelKey: string }[] = [
        { key: 'system', icon: '🪄', labelKey: 'profile.themeSystem' },
        { key: 'light',  icon: '☀',  labelKey: 'profile.themeLight'  },
        { key: 'dark',   icon: '🌙', labelKey: 'profile.themeDark'   },
    ];
    const onSelect = async (key: ThemePreference) => {
        if (key === pref) return;
        await setThemePreference(key);
        Alert.alert(t('profile.themeRestartTitle'), t('profile.themeRestartBody'));
    };
    return (
        <View style={styles.chipRow}>
            {options.map((o) => (
                <Chip
                    key={o.key}
                    label={t(o.labelKey)}
                    icon={o.icon}
                    selected={pref === o.key}
                    onPress={() => onSelect(o.key)}
                />
            ))}
        </View>
    );
}

const styles = StyleSheet.create({
    safe: { flex: 1, backgroundColor: colors.background },
    content: { padding: spacing.l, gap: spacing.m, paddingBottom: spacing.xxl },
    row: { flexDirection: 'row', gap: spacing.s },

    chipRow: { flexDirection: 'row', gap: spacing.s, flexWrap: 'wrap' },

    settingsHead: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.m,
    },
    toggleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.m },

    input: {
        flex: 1,
        backgroundColor: colors.surfaceAlt,
        color: colors.text,
        borderRadius: radius.m,
        padding: spacing.m,
        borderWidth: 1,
        borderColor: colors.border,
        textAlign: 'center',
        fontSize: 16,
        letterSpacing: 1.2,
    },

    mockBadge: {
        marginTop: spacing.m,
        paddingHorizontal: spacing.s,
        paddingVertical: spacing.xs,
        backgroundColor: colors.warningSoft,
        borderRadius: radius.s,
        alignSelf: 'flex-start',
    },
    mockBadgeText: {
        ...typography.micro,
        color: colors.warning,
    },
});

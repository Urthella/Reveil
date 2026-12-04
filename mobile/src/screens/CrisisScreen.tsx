import React from 'react';
import { Alert, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import PrimaryButton from '../components/PrimaryButton';
import { getLocale, t } from '../services/i18n';
import { colors, radius, spacing, typography } from '../theme';

// A screen, not Alert.alert: Android shows only the first 3 Alert buttons, which hid 112.
const CRISIS_LINES: { labelKey: string; number: string }[] = [
    { labelKey: 'recovery.crisisYedam', number: '115' },
    { labelKey: 'recovery.crisisSabim', number: '184' },
    { labelKey: 'recovery.crisisEmergency', number: '112' },
    { labelKey: 'recovery.crisisIntl988', number: '988' },
    { labelKey: 'recovery.crisisSamaritans', number: '116123' },
];

async function callNumber(number: string) {
    const url = `tel:${number}`;
    try {
        if (await Linking.canOpenURL(url)) await Linking.openURL(url);
        else Alert.alert(getLocale() === 'tr' ? 'Arama desteklenmiyor' : 'Calling not supported', number);
    } catch {
        Alert.alert(getLocale() === 'tr' ? 'Hata' : 'Error', number);
    }
}

export default function CrisisScreen({ navigation }: any) {
    const tr = getLocale() === 'tr';

    return (
        <SafeAreaView style={styles.safe} edges={['bottom']}>
            <ScrollView contentContainerStyle={styles.content}>
                <View style={styles.group}>
                    <Text style={typography.h1}>{t('recovery.crisisTitle')}</Text>
                    <Text style={typography.body}>{t('recovery.crisisBody')}</Text>
                </View>

                <PrimaryButton
                    title={tr ? 'Sakinleş (nefes)' : 'Slow down (breathing)'}
                    tone="tonal"
                    onPress={() => navigation.navigate('Breathing')}
                />

                <View style={styles.group}>
                    {CRISIS_LINES.map((ln) => (
                        <Pressable
                            key={ln.number}
                            onPress={() => { void callNumber(ln.number); }}
                            accessibilityRole="button"
                            accessibilityLabel={`${t(ln.labelKey)}. ${t('recovery.crisisCall')}`}
                            style={({ pressed }) => [styles.line, pressed ? styles.linePressed : null]}
                        >
                            <Text style={[typography.bodyStrong, styles.lineLabel]}>{t(ln.labelKey)}</Text>
                            <Text style={styles.lineCall}>{t('recovery.crisisCall')}</Text>
                        </Pressable>
                    ))}
                </View>

                <Text style={typography.caption}>{t('recovery.crisisDisclaimer')}</Text>
            </ScrollView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    safe: { flex: 1, backgroundColor: colors.background },
    content: { padding: spacing.l, gap: spacing.l, paddingBottom: spacing.xxl },
    group: { gap: spacing.s },
    line: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.m,
        minHeight: 56,
        paddingVertical: spacing.s,
        paddingHorizontal: spacing.m,
        borderRadius: radius.m,
        borderWidth: 1,
        borderColor: colors.border,
        backgroundColor: colors.surface,
    },
    linePressed: { backgroundColor: colors.primarySoft },
    lineLabel: { flex: 1 },
    lineCall: { ...typography.button, color: colors.primary },
});

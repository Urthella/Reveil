import React from 'react';
import { Alert, Linking, Pressable, StyleSheet, Text } from 'react-native';
import { getLocale, t } from '../services/i18n';
import { hapticWarning } from '../services/haptics';
import { colors, radius, spacing, typography } from '../theme';

interface Props {
    /** Optional callback so the host screen can navigate to the breathing
     * exercise from the same Alert. If omitted, only crisis lines are shown. */
    onBreathing?: () => void;
}

const CRISIS_LINES: { labelKey: string; number: string }[] = [
    { labelKey: 'recovery.crisisYedam', number: '115' },
    { labelKey: 'recovery.crisisSabim', number: '184' },
    { labelKey: 'recovery.crisisEmergency', number: '112' },
    { labelKey: 'recovery.crisisIntl988', number: '988' },
    { labelKey: 'recovery.crisisSamaritans', number: '116123' },
];

async function callNumber(raw: string) {
    const cleaned = raw.replace(/[^0-9+]/g, '');
    const url = `tel:${cleaned}`;
    try {
        const supported = await Linking.canOpenURL(url);
        if (supported) await Linking.openURL(url);
        else Alert.alert(getLocale() === 'tr' ? 'Arama desteklenmiyor' : 'Calling not supported', cleaned);
    } catch {
        Alert.alert(getLocale() === 'tr' ? 'Hata' : 'Error', cleaned);
    }
}

/** Full-bleed panic button — surfaced on the Dashboard so a user in a craving
 * moment doesn't have to navigate into a habit detail first. Tap → Alert
 * with breathing exercise + 5 crisis lines + safety disclaimer. */
export default function PanicButton({ onBreathing }: Props) {
    const tr = getLocale() === 'tr';

    const open = () => {
        hapticWarning();
        const buttons: { text: string; onPress: () => void }[] = [];
        if (onBreathing) {
            buttons.push({
                text: tr ? '🧘 Sakinleş (nefes)' : '🧘 Slow down (breathing)',
                onPress: () => { onBreathing(); },
            });
        }
        for (const ln of CRISIS_LINES) {
            buttons.push({
                text: t(ln.labelKey),
                onPress: () => { void callNumber(ln.number); },
            });
        }
        buttons.push({ text: t('recovery.crisisClose'), onPress: () => undefined });
        Alert.alert(
            t('recovery.crisisTitle'),
            `${t('recovery.crisisBody')}\n\n⚠️ ${t('recovery.crisisDisclaimer')}`,
            buttons,
            { cancelable: true },
        );
    };

    return (
        <Pressable
            onPress={open}
            accessibilityRole="button"
            accessibilityLabel={t('recovery.crisisCta')}
            accessibilityHint={tr ? 'Kriz hatları ve nefes egzersizi' : 'Crisis lines and breathing exercise'}
            style={styles.button}
        >
            <Text style={styles.icon}>🆘</Text>
            <Text style={[typography.bodyStrong, { color: '#FFFFFF' }]}>
                {t('recovery.crisisCta')}
            </Text>
        </Pressable>
    );
}

const styles = StyleSheet.create({
    button: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: spacing.s,
        backgroundColor: colors.error,
        borderRadius: radius.m,
        paddingVertical: spacing.m,
        paddingHorizontal: spacing.l,
        // Slight shadow so it never blends with surrounding cards.
        shadowColor: '#000',
        shadowOpacity: 0.25,
        shadowRadius: 8,
        elevation: 4,
    },
    icon: { fontSize: 22 },
});

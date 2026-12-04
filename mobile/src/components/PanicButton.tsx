import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { getLocale, t } from '../services/i18n';
import { hapticWarning } from '../services/haptics';
import { colors, radius, spacing, typography } from '../theme';

interface Props {
    /** Opens the Crisis screen (breathing exercise + support lines). */
    onOpen: () => void;
}

/** Full-bleed panic button — surfaced on the Dashboard so a user in a craving
 * moment doesn't have to navigate into a habit detail first. */
export default function PanicButton({ onOpen }: Props) {
    const tr = getLocale() === 'tr';

    const open = () => {
        hapticWarning();
        onOpen();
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

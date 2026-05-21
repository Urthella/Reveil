import React from 'react';
import { StyleSheet, Text, View, ViewStyle } from 'react-native';
import { colors, radius, spacing, typography } from '../theme';

export type StatTone = 'neutral' | 'primary' | 'success' | 'warning' | 'danger';

interface Props {
    label: string;
    value: string | number;
    /** Optional tiny line below the value (delta, sub-label). */
    hint?: string;
    /** Leading glyph (emoji or single character). */
    icon?: string;
    /** Color of the value text + icon accent. */
    tone?: StatTone;
    style?: ViewStyle;
}

/** Compact tile for showing a single metric inside a card row. Three of
 * these side by side replace the old inline `rowItem` flex hack and read
 * more like a designed dashboard. */
export default function StatTile({ label, value, hint, icon, tone = 'neutral', style }: Props) {
    const accent = toneColor(tone);
    return (
        <View style={[styles.tile, style]}>
            <View style={styles.headerRow}>
                {icon ? <Text style={[styles.icon, { color: accent }]}>{icon}</Text> : null}
                <Text style={typography.caption} numberOfLines={1}>{label}</Text>
            </View>
            <Text style={[styles.value, { color: accent }]} numberOfLines={1}>{value}</Text>
            {hint ? <Text style={typography.micro} numberOfLines={1}>{hint}</Text> : null}
        </View>
    );
}

function toneColor(tone: StatTone): string {
    switch (tone) {
        case 'primary': return colors.primary;
        case 'success': return colors.secondary;
        case 'warning': return colors.warning;
        case 'danger':  return colors.error;
        default:        return colors.text;
    }
}

const styles = StyleSheet.create({
    tile: {
        flex: 1,
        backgroundColor: colors.surfaceAlt,
        borderRadius: radius.m,
        padding: spacing.m,
        gap: spacing.xxs,
        minWidth: 0, // allow flex children to shrink so numberOfLines kicks in
    },
    headerRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
    },
    icon: {
        fontSize: 14,
    },
    value: {
        ...typography.h2,
        marginTop: spacing.xxs,
    },
});

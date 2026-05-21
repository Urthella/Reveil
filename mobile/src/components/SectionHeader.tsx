import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, spacing, typography } from '../theme';

interface Props {
    title: string;
    /** Optional small caps "eyebrow" rendered above the title. */
    overline?: string;
    /** Right-aligned text action ("See all", "Edit") that fires `onAction`. */
    action?: string;
    onAction?: () => void;
}

/** Lightweight section header for grouping cards under a labelled band.
 * Uses the new `overline` typography style for the all-caps eyebrow and
 * the existing `h3` style for the main title. */
export default function SectionHeader({ title, overline, action, onAction }: Props) {
    return (
        <View style={styles.row}>
            <View style={{ flex: 1 }}>
                {overline ? <Text style={typography.overline}>{overline}</Text> : null}
                <Text style={typography.h3}>{title}</Text>
            </View>
            {action ? (
                <Pressable
                    onPress={onAction}
                    accessibilityRole="button"
                    accessibilityLabel={action}
                    hitSlop={8}
                >
                    <Text style={[typography.label, { color: colors.primary }]}>{action}</Text>
                </Pressable>
            ) : null}
        </View>
    );
}

const styles = StyleSheet.create({
    row: {
        flexDirection: 'row',
        alignItems: 'flex-end',
        justifyContent: 'space-between',
        paddingHorizontal: spacing.xs,
        marginTop: spacing.s,
    },
});

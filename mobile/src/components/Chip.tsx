import React from 'react';
import { Pressable, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { colors, radius, spacing, typography } from '../theme';

interface Props {
    label: string;
    selected?: boolean;
    onPress?: () => void;
    /** Leading glyph (emoji or single character). */
    icon?: string;
    disabled?: boolean;
    /** Accessibility role. `radio` is correct for single-select chip groups. */
    role?: 'radio' | 'button';
    accessibilityLabel?: string;
    style?: ViewStyle;
}

/** Selectable label chip — used for language/tone/theme/density pickers
 * and any place a small enumerated control fits better than a button row.
 * Selected state uses `primarySoft` background + primary text so it reads
 * as "filled" without being as loud as a primary button. */
export default function Chip({
    label,
    selected = false,
    onPress,
    icon,
    disabled = false,
    role = 'radio',
    accessibilityLabel,
    style,
}: Props) {
    return (
        <Pressable
            onPress={onPress}
            disabled={disabled || !onPress}
            accessibilityRole={role}
            accessibilityState={{ selected, disabled }}
            accessibilityLabel={accessibilityLabel ?? label}
            style={({ pressed }) => [
                styles.base,
                selected ? styles.selected : styles.unselected,
                pressed && !disabled ? { opacity: 0.7 } : null,
                disabled ? { opacity: 0.4 } : null,
                style,
            ]}
        >
            <View style={styles.inner}>
                {icon ? <Text style={styles.icon}>{icon}</Text> : null}
                <Text
                    style={[
                        typography.label,
                        { color: selected ? colors.primary : colors.textSecondary },
                    ]}
                >
                    {label}
                </Text>
            </View>
        </Pressable>
    );
}

const styles = StyleSheet.create({
    base: {
        paddingVertical: spacing.s,
        paddingHorizontal: spacing.m,
        borderRadius: radius.pill,
        borderWidth: 1,
        minHeight: 36, // accessible tap target
    },
    selected:   { backgroundColor: colors.primarySoft, borderColor: colors.primary },
    unselected: { backgroundColor: colors.surface,     borderColor: colors.border  },
    inner: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
    },
    icon: {
        fontSize: 14,
    },
});

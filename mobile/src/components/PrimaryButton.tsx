import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { colors, radius, spacing, typography } from '../theme';
import { useReducedMotion } from '../services/accessibility';

/** Visual tone. New `tonal/success/danger` join the original `primary/ghost`.
 * Existing callers using `variant="primary" | "ghost"` keep working — those
 * just map to the same tones under the hood. */
export type ButtonTone = 'primary' | 'ghost' | 'tonal' | 'success' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

interface Props {
    title: string;
    onPress: () => void;
    loading?: boolean;
    disabled?: boolean;
    /** Legacy prop — still accepted. Prefer `tone`. */
    variant?: 'primary' | 'ghost';
    tone?: ButtonTone;
    size?: ButtonSize;
    /** Leading icon (emoji or text glyph). Sits 6px left of the title. */
    icon?: string;
    style?: ViewStyle;
    accessibilityHint?: string;
    accessibilityLabel?: string;
    testID?: string;
}

export default function PrimaryButton({
    title,
    onPress,
    loading,
    disabled,
    variant,
    tone,
    size = 'md',
    icon,
    style,
    accessibilityHint,
    accessibilityLabel,
    testID,
}: Props) {
    const resolvedTone: ButtonTone = tone ?? (variant === 'ghost' ? 'ghost' : 'primary');
    const isDisabled = !!(disabled || loading);
    const palette = palettes[resolvedTone];
    const dims = sizes[size];
    const reducedMotion = useReducedMotion();

    return (
        <Pressable
            onPress={onPress}
            disabled={isDisabled}
            accessible
            accessibilityRole="button"
            accessibilityLabel={accessibilityLabel ?? title}
            accessibilityHint={accessibilityHint}
            accessibilityState={{ disabled: isDisabled, busy: !!loading }}
            testID={testID}
            style={({ pressed }) => [
                styles.base,
                {
                    backgroundColor: palette.bg,
                    borderColor: palette.border,
                    paddingVertical: dims.padY,
                    paddingHorizontal: dims.padX,
                    minHeight: dims.minHeight,
                },
                pressed && !isDisabled ? (reducedMotion ? { opacity: 0.82 } : { opacity: 0.82, transform: [{ scale: 0.98 }] }) : null,
                isDisabled ? { opacity: 0.45 } : null,
                style,
            ]}
        >
            {loading ? (
                <ActivityIndicator color={palette.fg} accessibilityLabel="Loading" />
            ) : (
                <View style={styles.content}>
                    {icon ? <Text style={[styles.icon, { color: palette.fg, fontSize: dims.iconSize }]}>{icon}</Text> : null}
                    <Text
                        numberOfLines={1}
                        style={[
                            typography.button,
                            { color: palette.fg, fontSize: dims.fontSize },
                        ]}
                    >
                        {title}
                    </Text>
                </View>
            )}
        </Pressable>
    );
}

interface TonePalette { bg: string; fg: string; border: string }

// Resolved lazily so theme switches at runtime are picked up — colors object
// is mutated by applyTheme(), but property accessors evaluate per render.
const palettes: Record<ButtonTone, TonePalette> = new Proxy({} as Record<ButtonTone, TonePalette>, {
    get(_t, key: ButtonTone) {
        switch (key) {
            case 'primary': return { bg: colors.primary,       fg: colors.textOnPrimary,   border: colors.primary };
            case 'success': return { bg: colors.secondary,     fg: colors.textOnSecondary, border: colors.secondary };
            case 'tonal':   return { bg: colors.primarySoft,   fg: colors.primary,         border: 'transparent' };
            case 'danger':  return { bg: colors.errorSoft,     fg: colors.error,           border: colors.error };
            case 'ghost':
            default:        return { bg: 'transparent',        fg: colors.primary,         border: colors.primary };
        }
    },
});

const sizes: Record<ButtonSize, { padY: number; padX: number; minHeight: number; fontSize: number; iconSize: number }> = {
    sm: { padY: spacing.s,           padX: spacing.m, minHeight: 36, fontSize: 14, iconSize: 14 },
    md: { padY: spacing.m - 2,       padX: spacing.l, minHeight: 48, fontSize: 16, iconSize: 16 },
    lg: { padY: spacing.m + 2,       padX: spacing.l, minHeight: 56, fontSize: 17, iconSize: 18 },
};

const styles = StyleSheet.create({
    base: {
        borderRadius: radius.m,
        borderWidth: 1,
        alignItems: 'center',
        justifyContent: 'center',
    },
    content: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
    },
    icon: {
        fontWeight: '600',
    },
});

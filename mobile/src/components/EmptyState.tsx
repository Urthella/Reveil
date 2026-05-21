import React from 'react';
import { StyleSheet, Text, View, ViewStyle } from 'react-native';
import PrimaryButton from './PrimaryButton';
import { colors, spacing, typography } from '../theme';

interface Props {
    icon: string;
    title: string;
    body: string;
    ctaLabel?: string;
    onCtaPress?: () => void;
    style?: ViewStyle;
}

/** Consistent empty-state card across screens. Always shows an icon + title +
 * supportive copy; CTA button is optional and renders only when both label
 * and handler are provided. */
export default function EmptyState({ icon, title, body, ctaLabel, onCtaPress, style }: Props) {
    return (
        <View style={[styles.card, style]} accessibilityRole="summary" accessibilityLabel={`${title}. ${body}`}>
            <Text style={styles.icon}>{icon}</Text>
            <Text style={typography.h3}>{title}</Text>
            <Text style={[typography.body, styles.body]}>{body}</Text>
            {ctaLabel && onCtaPress ? (
                <PrimaryButton title={ctaLabel} onPress={onCtaPress} style={{ marginTop: spacing.m }} />
            ) : null}
        </View>
    );
}

const styles = StyleSheet.create({
    card: {
        alignItems: 'center',
        padding: spacing.xl,
        gap: spacing.s,
    },
    icon: { fontSize: 48 },
    body: { textAlign: 'center', color: colors.textSecondary },
});

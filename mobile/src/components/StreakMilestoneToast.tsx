import React, { useEffect, useRef } from 'react';
import { Animated, Pressable, StyleSheet, Text } from 'react-native';
import { getLocale, t } from '../services/i18n';
import { colors, radius, spacing, typography } from '../theme';

export interface StreakMilestone {
    habitTitle: string;
    /** 7, 14, or 30 */
    days: 7 | 14 | 30;
    /** Recovery-category milestones use trauma-informed body copy; other
     * categories use the generic "habit is locking in" body. */
    isRecovery: boolean;
}

interface Props {
    milestone: StreakMilestone;
    onDismiss: () => void;
}

const ICONS: Record<number, string> = {
    7: '🔥',
    14: '🌱',
    30: '🏆',
};

const BORDERS: Record<number, string> = {
    7: colors.warning,
    14: colors.secondary,
    30: colors.success,
};

export default function StreakMilestoneToast({ milestone, onDismiss }: Props) {
    const translateY = useRef(new Animated.Value(-180)).current;
    const opacity = useRef(new Animated.Value(0)).current;
    const scale = useRef(new Animated.Value(0.9)).current;

    useEffect(() => {
        Animated.parallel([
            Animated.spring(translateY, { toValue: 0, useNativeDriver: true, tension: 60, friction: 10 }),
            Animated.timing(opacity, { toValue: 1, duration: 250, useNativeDriver: true }),
            Animated.spring(scale, { toValue: 1, useNativeDriver: true, tension: 80, friction: 10 }),
        ]).start();
        const timer = setTimeout(dismiss, 5000);
        return () => clearTimeout(timer);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const dismiss = () => {
        Animated.parallel([
            Animated.timing(translateY, { toValue: -180, duration: 250, useNativeDriver: true }),
            Animated.timing(opacity, { toValue: 0, duration: 250, useNativeDriver: true }),
        ]).start(() => onDismiss());
    };

    const tr = getLocale() === 'tr';
    const titleKey = milestone.isRecovery
        ? `milestone.day${milestone.days}Title`
        : `milestone.day${milestone.days}TitleGeneric`;
    const bodyKey = milestone.isRecovery
        ? `milestone.day${milestone.days}Body`
        : `milestone.day${milestone.days}BodyGeneric`;

    // Day 14 has no generic variant — fall back to recovery copy or a soft default.
    const title = t(titleKey);
    const body = t(bodyKey);
    const subject = `"${milestone.habitTitle}"`;

    return (
        <Animated.View
            pointerEvents="box-none"
            style={[styles.container, { transform: [{ translateY }, { scale }], opacity }]}
        >
            <Pressable
                onPress={dismiss}
                accessibilityRole="alert"
                accessibilityLabel={tr ? `${milestone.days} günlük seri: ${milestone.habitTitle}` : `${milestone.days}-day streak: ${milestone.habitTitle}`}
                style={[styles.card, { borderColor: BORDERS[milestone.days] }]}
            >
                <Text style={styles.icon}>{ICONS[milestone.days]}</Text>
                <Text style={typography.h2}>{title}</Text>
                <Text style={[typography.caption, styles.subject]}>{subject}</Text>
                <Text style={[typography.body, styles.body]}>{body}</Text>
            </Pressable>
        </Animated.View>
    );
}

const styles = StyleSheet.create({
    container: {
        position: 'absolute',
        top: spacing.l,
        left: spacing.l,
        right: spacing.l,
        zIndex: 52,
    },
    card: {
        alignItems: 'center',
        gap: spacing.xs,
        padding: spacing.l,
        backgroundColor: colors.surface,
        borderWidth: 2,
        borderRadius: radius.l,
        shadowColor: '#000',
        shadowOpacity: 0.35,
        shadowRadius: 14,
        elevation: 8,
    },
    icon: { fontSize: 44 },
    subject: { color: colors.textSecondary },
    body: { textAlign: 'center', marginTop: spacing.xs },
});

import React, { useEffect, useRef, useState } from 'react';
import { Animated, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { t } from '../services/i18n';
import { prefs } from '../services/preferences';
import { colors, radius, spacing, typography } from '../theme';

interface TourStep {
    titleKey: string;
    bodyKey: string;
    icon: string;
}

const STEPS: TourStep[] = [
    { titleKey: 'tour.welcomeTitle', bodyKey: 'tour.welcomeBody', icon: '👋' },
    { titleKey: 'tour.step1Title', bodyKey: 'tour.step1Body', icon: '📊' },
    { titleKey: 'tour.step2Title', bodyKey: 'tour.step2Body', icon: '✓' },
    { titleKey: 'tour.step3Title', bodyKey: 'tour.step3Body', icon: '🤖' },
];

interface Props {
    visible: boolean;
    onComplete: () => void;
}

export default function AppTour({ visible, onComplete }: Props) {
    const [index, setIndex] = useState(0);
    const fade = useRef(new Animated.Value(0)).current;
    const slide = useRef(new Animated.Value(20)).current;

    useEffect(() => {
        if (!visible) return;
        Animated.parallel([
            Animated.timing(fade, { toValue: 1, duration: 200, useNativeDriver: true }),
            Animated.spring(slide, { toValue: 0, useNativeDriver: true, tension: 80, friction: 12 }),
        ]).start();
        setIndex(0);
    }, [visible]);

    const finish = async () => {
        await prefs.setTourCompleted(true);
        onComplete();
    };

    const step = STEPS[index];
    const isLast = index === STEPS.length - 1;

    return (
        <Modal visible={visible} transparent animationType="fade" onRequestClose={finish}>
            <Pressable style={styles.backdrop} onPress={finish} accessibilityLabel={t('tour.skip')}>
                <Animated.View style={[styles.cardWrapper, { opacity: fade, transform: [{ translateY: slide }] }]}>
                    <Pressable
                        style={styles.card}
                        // Stop propagation so taps on the card don't dismiss.
                        onPress={(e) => e.stopPropagation()}
                    >
                        <View style={styles.dotRow} accessibilityRole="tablist">
                            {STEPS.map((_, i) => (
                                <View
                                    key={i}
                                    style={[styles.dot, i === index ? styles.dotActive : null]}
                                    accessibilityRole="tab"
                                    accessibilityState={{ selected: i === index }}
                                />
                            ))}
                        </View>
                        <Text style={styles.icon}>{step.icon}</Text>
                        <Text style={typography.h2}>{t(step.titleKey)}</Text>
                        <Text style={[typography.body, styles.body]}>{t(step.bodyKey)}</Text>
                        <View style={styles.actions}>
                            {!isLast ? (
                                <Pressable
                                    onPress={finish}
                                    accessibilityRole="button"
                                    accessibilityLabel={t('tour.skip')}
                                    style={styles.ghostBtn}
                                >
                                    <Text style={[typography.button, { color: colors.textSecondary }]}>{t('tour.skip')}</Text>
                                </Pressable>
                            ) : null}
                            <Pressable
                                onPress={() => {
                                    if (isLast) finish();
                                    else setIndex((i) => Math.min(i + 1, STEPS.length - 1));
                                }}
                                accessibilityRole="button"
                                accessibilityLabel={isLast ? t('tour.done') : t('tour.next')}
                                style={styles.primaryBtn}
                            >
                                <Text style={[typography.button, { color: '#FFFFFF' }]}>
                                    {isLast ? t('tour.done') : t('tour.next')}
                                </Text>
                            </Pressable>
                        </View>
                    </Pressable>
                </Animated.View>
            </Pressable>
        </Modal>
    );
}

const styles = StyleSheet.create({
    backdrop: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.6)',
        justifyContent: 'center',
        alignItems: 'center',
        padding: spacing.l,
    },
    cardWrapper: { width: '100%', maxWidth: 420 },
    card: {
        backgroundColor: colors.surface,
        borderRadius: radius.l,
        padding: spacing.xl,
        alignItems: 'center',
        gap: spacing.m,
        borderWidth: 1,
        borderColor: colors.border,
    },
    dotRow: { flexDirection: 'row', gap: spacing.xs },
    dot: { width: 8, height: 8, borderRadius: radius.pill, backgroundColor: colors.border },
    dotActive: { backgroundColor: colors.primary, width: 20 },
    icon: { fontSize: 56 },
    body: { textAlign: 'center', color: colors.textSecondary },
    actions: { flexDirection: 'row', gap: spacing.m, marginTop: spacing.m, width: '100%' },
    ghostBtn: {
        flex: 1,
        paddingVertical: spacing.m,
        borderRadius: radius.m,
        borderWidth: 1,
        borderColor: colors.border,
        alignItems: 'center',
    },
    primaryBtn: {
        flex: 1,
        paddingVertical: spacing.m,
        borderRadius: radius.m,
        backgroundColor: colors.primary,
        alignItems: 'center',
    },
});

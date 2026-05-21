import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, View, ViewStyle } from 'react-native';
import { colors, radius } from '../theme';
import { useReducedMotion } from '../services/accessibility';

interface SkeletonProps {
    width?: number | string;
    height?: number;
    style?: ViewStyle;
    /** Make a circular skeleton (e.g. for avatars / progress ring placeholders). */
    circle?: boolean;
}

/** Animated placeholder block. Pulses between two surface tones so the user
 * sees content is loading but the layout doesn't jump when real data arrives. */
export function Skeleton({ width = '100%', height = 16, style, circle }: SkeletonProps) {
    const reduced = useReducedMotion();
    const pulse = useRef(new Animated.Value(0)).current;

    useEffect(() => {
        if (reduced) return; // honor OS Reduce Motion — show static surface tone
        const loop = Animated.loop(
            Animated.sequence([
                Animated.timing(pulse, { toValue: 1, duration: 900, useNativeDriver: false }),
                Animated.timing(pulse, { toValue: 0, duration: 900, useNativeDriver: false }),
            ]),
        );
        loop.start();
        return () => loop.stop();
    }, [pulse, reduced]);

    const backgroundColor = reduced
        ? colors.surfaceAlt
        : pulse.interpolate({
            inputRange: [0, 1],
            outputRange: [colors.surface, colors.surfaceAlt],
        });

    return (
        <Animated.View
            accessibilityLabel="Loading"
            accessibilityRole="progressbar"
            style={[
                {
                    width: width as any,
                    height: circle ? width as any : height,
                    borderRadius: circle ? radius.pill : radius.s,
                    backgroundColor,
                },
                style,
            ]}
        />
    );
}

interface SkeletonCardProps {
    lines?: number;
    /** Show a leading circular avatar block (for badges/progress rings). */
    avatar?: boolean;
    style?: ViewStyle;
}

/** Card-shaped skeleton with a title row and N body lines. */
export function SkeletonCard({ lines = 2, avatar, style }: SkeletonCardProps) {
    return (
        <View style={[styles.card, style]}>
            <View style={styles.headerRow}>
                {avatar ? <Skeleton width={40} circle /> : null}
                <View style={{ flex: 1, gap: 6 }}>
                    <Skeleton width="60%" height={14} />
                    <Skeleton width="40%" height={10} />
                </View>
            </View>
            <View style={{ marginTop: 12, gap: 8 }}>
                {Array.from({ length: lines }).map((_, i) => (
                    <Skeleton key={i} width={i === lines - 1 ? '80%' : '100%'} height={10} />
                ))}
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    card: {
        backgroundColor: colors.surface,
        borderRadius: radius.l,
        borderWidth: 1,
        borderColor: colors.border,
        padding: 16,
    },
    headerRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
    },
});

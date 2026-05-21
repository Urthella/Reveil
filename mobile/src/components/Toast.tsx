import React, { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text } from 'react-native';
import { subscribeToasts, ToastEvent } from '../services/toast';
import { colors, radius, spacing, typography } from '../theme';

/** Root-level toast renderer. Mount once in App.tsx; everywhere else uses
 * showToast() from services/toast.ts. Queue depth = 1 (latest replaces). */
export default function Toast() {
    const [current, setCurrent] = useState<ToastEvent | null>(null);
    const translateY = useRef(new Animated.Value(120)).current;
    const opacity = useRef(new Animated.Value(0)).current;
    const dismissTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

    useEffect(() => {
        return subscribeToasts((evt) => {
            setCurrent(evt);
        });
    }, []);

    useEffect(() => {
        if (!current) return;
        Animated.parallel([
            Animated.spring(translateY, { toValue: 0, useNativeDriver: true, tension: 70, friction: 11 }),
            Animated.timing(opacity, { toValue: 1, duration: 180, useNativeDriver: true }),
        ]).start();
        if (dismissTimer.current) clearTimeout(dismissTimer.current);
        dismissTimer.current = setTimeout(dismiss, 3500);
        return () => { if (dismissTimer.current) clearTimeout(dismissTimer.current); };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [current?.id]);

    const dismiss = () => {
        Animated.parallel([
            Animated.timing(translateY, { toValue: 120, duration: 200, useNativeDriver: true }),
            Animated.timing(opacity, { toValue: 0, duration: 200, useNativeDriver: true }),
        ]).start(() => setCurrent(null));
    };

    if (!current) return null;

    const toneStyle = current.tone === 'warning'
        ? { borderColor: colors.warning }
        : current.tone === 'success'
            ? { borderColor: colors.success }
            : { borderColor: colors.primary };

    return (
        <Animated.View
            pointerEvents="box-none"
            style={[styles.container, { transform: [{ translateY }], opacity }]}
        >
            <Pressable
                onPress={dismiss}
                accessibilityRole="alert"
                accessibilityLabel={current.message}
                style={[styles.card, toneStyle]}
            >
                <Text style={typography.body}>{current.message}</Text>
            </Pressable>
        </Animated.View>
    );
}

const styles = StyleSheet.create({
    container: {
        position: 'absolute',
        bottom: spacing.xl,
        left: spacing.l,
        right: spacing.l,
        zIndex: 60,
    },
    card: {
        backgroundColor: colors.surface,
        borderWidth: 1,
        borderRadius: radius.m,
        paddingVertical: spacing.m,
        paddingHorizontal: spacing.l,
        shadowColor: '#000',
        shadowOpacity: 0.25,
        shadowRadius: 12,
        elevation: 6,
    },
});

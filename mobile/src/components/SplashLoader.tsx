import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { colors, spacing, typography } from '../theme';

/** Animated splash placeholder shown while App.tsx is initialising
 * (theme + locale + density + onboarding state). Plays a single
 * sunrise-arc fade-in to match the brand mark. */
export default function SplashLoader() {
    const fade = useRef(new Animated.Value(0)).current;
    const lift = useRef(new Animated.Value(30)).current;
    const pulse = useRef(new Animated.Value(0)).current;

    useEffect(() => {
        Animated.parallel([
            Animated.timing(fade, { toValue: 1, duration: 600, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
            Animated.spring(lift, { toValue: 0, useNativeDriver: true, tension: 50, friction: 9 }),
        ]).start();
        Animated.loop(
            Animated.sequence([
                Animated.timing(pulse, { toValue: 1, duration: 900, useNativeDriver: false }),
                Animated.timing(pulse, { toValue: 0, duration: 900, useNativeDriver: false }),
            ]),
        ).start();
    }, [fade, lift, pulse]);

    const dotOpacity = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] });

    return (
        <View style={[styles.container, { backgroundColor: colors.background }]}>
            <Animated.View style={{ opacity: fade, transform: [{ translateY: lift }], alignItems: 'center' }}>
                <Text style={styles.mark}>☀️</Text>
                <Text style={[typography.h1, { color: colors.text, marginTop: spacing.m }]}>Reveil</Text>
                <Text style={[typography.caption, { marginTop: spacing.xs }]}>Wake up to your habits</Text>
            </Animated.View>
            <View style={styles.dotsRow}>
                {[0, 1, 2].map((i) => (
                    <Animated.View
                        key={i}
                        style={[styles.dot, { backgroundColor: colors.primary, opacity: dotOpacity }]}
                    />
                ))}
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.xxl },
    mark: { fontSize: 72 },
    dotsRow: { flexDirection: 'row', gap: spacing.s },
    dot: { width: 8, height: 8, borderRadius: 4 },
});

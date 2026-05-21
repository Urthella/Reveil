import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import PrimaryButton from '../components/PrimaryButton';
import { getLocale } from '../services/i18n';
import { hapticTap } from '../services/haptics';
import { useReducedMotion } from '../services/accessibility';
import { colors, radius, spacing, typography } from '../theme';

/** Phases of the clinically-validated 4-7-8 breathing technique.
 * Inhale 4s through the nose → hold 7s → exhale 8s through the mouth.
 * One cycle = 19s. We recommend 4 cycles (~76s) which is enough to
 * activate parasympathetic dominance and detune a craving spike. */
type Phase = 'inhale' | 'hold' | 'exhale';

interface PhaseDef {
    key: Phase;
    durationMs: number;
    labelEn: string;
    labelTr: string;
    /** Target scale for the breathing circle at the END of this phase. */
    targetScale: number;
}

const PHASES: PhaseDef[] = [
    { key: 'inhale', durationMs: 4000, labelEn: 'Breathe in',  labelTr: 'Nefes al',   targetScale: 1.6 },
    { key: 'hold',   durationMs: 7000, labelEn: 'Hold',        labelTr: 'Tut',        targetScale: 1.6 },
    { key: 'exhale', durationMs: 8000, labelEn: 'Breathe out', labelTr: 'Nefes ver',  targetScale: 0.8 },
];

const TOTAL_CYCLES = 4;

export default function BreathingScreen({ navigation }: any) {
    const [running, setRunning] = useState(false);
    const [cycleIdx, setCycleIdx] = useState(0);
    const [phaseIdx, setPhaseIdx] = useState(0);
    const [secondsLeft, setSecondsLeft] = useState(PHASES[0].durationMs / 1000);
    const [done, setDone] = useState(false);
    const scale = useRef(new Animated.Value(0.8)).current;
    const phaseTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const tickTimer = useRef<ReturnType<typeof setInterval> | null>(null);

    const tr = getLocale() === 'tr';
    const phase = PHASES[phaseIdx];
    const reducedMotion = useReducedMotion();

    const stopTimers = () => {
        if (phaseTimer.current) { clearTimeout(phaseTimer.current); phaseTimer.current = null; }
        if (tickTimer.current) { clearInterval(tickTimer.current); tickTimer.current = null; }
    };

    const startPhase = (cIdx: number, pIdx: number) => {
        const def = PHASES[pIdx];
        setSecondsLeft(Math.ceil(def.durationMs / 1000));
        // When OS Reduce Motion is on, snap the circle to its phase size
        // instead of animating — the user still gets the breath-timing
        // information from the second-by-second countdown text below.
        if (reducedMotion) {
            scale.setValue(def.targetScale);
        } else {
            Animated.timing(scale, {
                toValue: def.targetScale,
                duration: def.durationMs,
                easing: Easing.inOut(Easing.quad),
                useNativeDriver: true,
            }).start();
        }
        // Second-by-second countdown text.
        tickTimer.current = setInterval(() => {
            setSecondsLeft((s) => Math.max(0, s - 1));
        }, 1000);
        phaseTimer.current = setTimeout(() => {
            stopTimers();
            const nextPhase = pIdx + 1;
            if (nextPhase < PHASES.length) {
                setPhaseIdx(nextPhase);
                startPhase(cIdx, nextPhase);
            } else {
                const nextCycle = cIdx + 1;
                if (nextCycle < TOTAL_CYCLES) {
                    setCycleIdx(nextCycle);
                    setPhaseIdx(0);
                    startPhase(nextCycle, 0);
                } else {
                    setRunning(false);
                    setDone(true);
                    hapticTap();
                }
            }
        }, def.durationMs);
    };

    const start = () => {
        hapticTap();
        setDone(false);
        setCycleIdx(0);
        setPhaseIdx(0);
        setRunning(true);
        startPhase(0, 0);
    };

    const stop = () => {
        stopTimers();
        scale.stopAnimation();
        setRunning(false);
    };

    useEffect(() => () => stopTimers(), []);

    return (
        <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
            <View style={styles.content}>
                <View style={styles.header}>
                    <Text style={typography.overline}>{tr ? 'NEFES' : 'BREATHE'}</Text>
                    <Text style={[typography.h2, { marginTop: spacing.xxs }]}>
                        {tr ? 'Sakinleş — 4-7-8' : 'Slow down — 4-7-8'}
                    </Text>
                    <Text style={[typography.caption, { textAlign: 'center', marginTop: spacing.s, maxWidth: 320 }]}>
                        {tr
                            ? '4 sn al, 7 sn tut, 8 sn ver. Bir döngü 19 sn. 4 döngü öneriliyor.'
                            : 'Inhale 4s, hold 7s, exhale 8s. One cycle is 19 seconds. We recommend 4 cycles.'}
                    </Text>
                </View>

                <View style={styles.circleWrap}>
                    <Animated.View style={[styles.glow, { transform: [{ scale }] }]} />
                    <Animated.View style={[styles.circle, { transform: [{ scale }] }]} />
                    <View style={styles.circleCore}>
                        {running ? (
                            <>
                                <Text style={styles.phaseLabel}>{tr ? phase.labelTr : phase.labelEn}</Text>
                                <Text style={styles.bigSeconds}>{secondsLeft}</Text>
                                <Text style={typography.micro}>
                                    {tr ? `DÖNGÜ ${cycleIdx + 1} / ${TOTAL_CYCLES}` : `CYCLE ${cycleIdx + 1} / ${TOTAL_CYCLES}`}
                                </Text>
                            </>
                        ) : done ? (
                            <>
                                <Text style={styles.doneIcon}>✓</Text>
                                <Text style={[typography.label, { color: colors.secondary, textAlign: 'center' }]}>
                                    {tr ? 'Bu krizi sen seçtin' : 'You rode through this one'}
                                </Text>
                            </>
                        ) : (
                            <Text style={[typography.caption, { textAlign: 'center', maxWidth: 140 }]}>
                                {tr ? 'Hazır olduğunda başla' : "Begin when you're ready"}
                            </Text>
                        )}
                    </View>
                </View>

                <View style={styles.actions}>
                    {!running ? (
                        <PrimaryButton
                            title={done ? (tr ? 'Tekrar' : 'Again') : (tr ? 'Başla' : 'Start')}
                            icon={done ? '↻' : '▶'}
                            tone="primary"
                            size="lg"
                            onPress={start}
                            style={{ flex: 1 }}
                        />
                    ) : (
                        <PrimaryButton
                            title={tr ? 'Durdur' : 'Stop'}
                            tone="ghost"
                            size="lg"
                            onPress={stop}
                            style={{ flex: 1 }}
                        />
                    )}
                    <PrimaryButton
                        title={tr ? 'Geri' : 'Back'}
                        tone="ghost"
                        size="lg"
                        onPress={() => navigation.goBack()}
                        style={{ flex: 1 }}
                    />
                </View>
            </View>
        </SafeAreaView>
    );
}

const CIRCLE = 200;
const GLOW = CIRCLE + 40;
const CORE = CIRCLE - 40;

const styles = StyleSheet.create({
    safe: { flex: 1, backgroundColor: colors.background },
    content: {
        flex: 1,
        padding: spacing.xl,
        alignItems: 'center',
        justifyContent: 'space-between',
    },

    header: { alignItems: 'center' },

    circleWrap: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        position: 'relative',
    },
    glow: {
        position: 'absolute',
        width: GLOW,
        height: GLOW,
        borderRadius: GLOW / 2,
        backgroundColor: colors.glow,
    },
    circle: {
        position: 'absolute',
        width: CIRCLE,
        height: CIRCLE,
        borderRadius: CIRCLE / 2,
        backgroundColor: colors.primary,
        opacity: 0.85,
    },
    circleCore: {
        width: CORE,
        height: CORE,
        borderRadius: CORE / 2,
        backgroundColor: colors.background,
        borderWidth: 1,
        borderColor: colors.border,
        alignItems: 'center',
        justifyContent: 'center',
        gap: spacing.xxs,
        zIndex: 2,
    },

    phaseLabel: {
        ...typography.overline,
        color: colors.primary,
    },
    bigSeconds: {
        ...typography.display,
        fontSize: 56,
        color: colors.text,
        lineHeight: 60,
    },
    doneIcon: {
        fontSize: 56,
        color: colors.secondary,
        fontWeight: '900',
    },

    actions: { flexDirection: 'row', gap: spacing.s, width: '100%' },
});

import React, { useEffect, useRef, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Chip from '../components/Chip';
import PrimaryButton from '../components/PrimaryButton';
import { useAuth } from '../services/auth';
import { isCrisisText } from '../services/crisis';
import { Experiment, experiments } from '../services/experiments';
import { pct, t } from '../services/i18n';
import { showToast } from '../services/toast';
import { colors, radius, spacing, typography } from '../theme';

const STEPS = [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100];

function Field({ label, value, onChange, placeholder }: {
    label: string; value: string; onChange: (v: string) => void; placeholder?: string;
}) {
    return (
        <View style={styles.field}>
            <Text style={typography.label}>{label}</Text>
            <TextInput
                style={styles.input}
                value={value}
                onChangeText={onChange}
                placeholder={placeholder}
                placeholderTextColor={colors.textMuted}
                accessibilityLabel={label}
                multiline
            />
        </View>
    );
}

function PercentPicker({ label, value, onChange }: {
    label: string; value: number | undefined; onChange: (v: number) => void;
}) {
    return (
        <View style={styles.field}>
            <Text style={typography.label}>{label}</Text>
            <View style={styles.chips} accessibilityRole="radiogroup">
                {STEPS.map((n) => (
                    <Chip
                        key={n}
                        label={pct(n)}
                        selected={value === n}
                        onPress={() => onChange(n)}
                        accessibilityLabel={`${label} ${pct(n)}`}
                        style={styles.chip}
                    />
                ))}
            </View>
        </View>
    );
}

export default function ExperimentEditScreen({ navigation, route }: any) {
    const uid = useAuth().user?.uid ?? '';
    const id: string | undefined = route.params?.id;
    const retestOf: string | undefined = route.params?.retestOf;
    const [existing, setExisting] = useState<Experiment | null>(null);
    const [loading, setLoading] = useState(!!(id || retestOf));
    const [belief, setBelief] = useState('');
    const [beliefBefore, setBeliefBefore] = useState<number | undefined>();
    const [prediction, setPrediction] = useState('');
    const [plan, setPlan] = useState('');
    const [outcome, setOutcome] = useState('');
    const [learned, setLearned] = useState('');
    const [beliefAfter, setBeliefAfter] = useState<number | undefined>();
    const saving = useRef(false);

    useEffect(() => {
        if (!id && !retestOf) return;
        experiments.list(uid).then((all) => {
            const found = all.find((e) => e.id === (id ?? retestOf));
            if (!found) return navigation.goBack(); // deleted elsewhere: don't open a blank form that would save a new one
            if (id) {
                setExisting(found);
                setBelief(found.belief);
                setBeliefBefore(found.beliefBefore);
                setPrediction(found.prediction);
                setPlan(found.plan);
            } else {
                // Re-test: same belief, starting from where the last experiment left it.
                setBelief(found.belief);
                setBeliefBefore(found.beliefAfter ?? found.beliefBefore);
            }
            setLoading(false);
        });
    }, [uid, id, retestOf, navigation]);

    const canStart = !!belief.trim() && beliefBefore !== undefined && !!prediction.trim() && !!plan.trim();
    const canFinish = canStart && !!outcome.trim() && beliefAfter !== undefined;

    const plannedFields = () => ({
        belief: belief.trim(),
        beliefBefore: beliefBefore!,
        prediction: prediction.trim(),
        plan: plan.trim(),
    });

    /** Save never blocks; a crisis-sounding text gets the support lines offered on the way out. */
    const saveAndLeave = async (experiment: Experiment) => {
        if (saving.current) return; // a fast double tap would otherwise store two new experiments
        saving.current = true;
        try {
            await experiments.save(uid, experiment);
        } catch {
            saving.current = false;
            return showToast(t('experiments.saveFailed'), 'warning');
        }
        const text = [experiment.belief, experiment.prediction, experiment.plan, experiment.outcome, experiment.learned].join(' ');
        if (!isCrisisText(text)) return navigation.goBack();
        Alert.alert(
            t('experiments.crisisTitle'),
            t('experiments.crisisBody'),
            [
                { text: t('experiments.supportLines'), onPress: () => navigation.replace('Crisis') },
                { text: t('experiments.ok'), onPress: () => navigation.goBack() },
            ],
            { cancelable: false },
        );
    };

    const start = async () => {
        if (!canStart) return;
        await saveAndLeave({
            id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
            ...plannedFields(),
            createdAt: new Date().toISOString(),
        });
    };

    const finish = async () => {
        if (!existing || !canFinish) return;
        await saveAndLeave({
            ...existing,
            ...plannedFields(),
            outcome: outcome.trim(),
            ...(learned.trim() ? { learned: learned.trim() } : {}),
            beliefAfter: beliefAfter!,
            closedAt: new Date().toISOString(),
        });
    };

    const saveChanges = async () => {
        if (!existing || !canStart) return;
        await saveAndLeave({ ...existing, ...plannedFields() });
    };

    const confirmDelete = () => {
        if (!existing) return;
        Alert.alert(t('common.delete'), t('experiments.deleteConfirm'), [
            { text: t('common.cancel'), style: 'cancel' },
            {
                text: t('common.delete'),
                style: 'destructive',
                onPress: async () => {
                    await experiments.remove(uid, existing.id);
                    navigation.goBack();
                },
            },
        ]);
    };

    const deleteButton = (
        <PrimaryButton title={t('common.delete')} tone="danger" size="md" onPress={confirmDelete} style={styles.section} />
    );

    if (loading) return <SafeAreaView style={styles.safe} edges={['bottom']} />;

    if (existing?.closedAt) {
        const rows: [string, string | undefined][] = [
            [t('experiments.belief'), existing.belief],
            [t('experiments.beliefBefore'), pct(existing.beliefBefore)],
            [t('experiments.prediction'), existing.prediction],
            [t('experiments.plan'), existing.plan],
            [t('experiments.outcome'), existing.outcome],
            [t('experiments.learned'), existing.learned],
            [t('experiments.beliefAfter'), existing.beliefAfter === undefined ? undefined : pct(existing.beliefAfter)],
        ];
        return (
            <SafeAreaView style={styles.safe} edges={['bottom']}>
                <ScrollView contentContainerStyle={styles.content}>
                    {rows.filter(([, value]) => value).map(([label, value]) => (
                        <View key={label} style={styles.field}>
                            <Text style={typography.label}>{label}</Text>
                            <Text style={[typography.body, { color: colors.text }]}>{value}</Text>
                        </View>
                    ))}
                    <PrimaryButton
                        title={t('experiments.retest')}
                        onPress={() => navigation.replace('ExperimentEdit', { retestOf: existing.id })}
                    />
                    {deleteButton}
                </ScrollView>
            </SafeAreaView>
        );
    }

    return (
        <SafeAreaView style={styles.safe} edges={['bottom']}>
            <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
                <Field label={t('experiments.belief')} value={belief} onChange={setBelief} placeholder={t('experiments.beliefHint')} />
                <PercentPicker label={t('experiments.beliefBefore')} value={beliefBefore} onChange={setBeliefBefore} />
                <Field label={t('experiments.prediction')} value={prediction} onChange={setPrediction} />
                <Field label={t('experiments.plan')} value={plan} onChange={setPlan} />
                {existing ? (
                    <>
                        <PrimaryButton title={t('experiments.saveChanges')} tone="tonal" onPress={saveChanges} disabled={!canStart} />
                        <Text style={[typography.h3, styles.section]}>{t('experiments.after')}</Text>
                        <Field label={t('experiments.outcome')} value={outcome} onChange={setOutcome} />
                        <Field label={t('experiments.learned')} value={learned} onChange={setLearned} />
                        <PercentPicker label={t('experiments.beliefAfter')} value={beliefAfter} onChange={setBeliefAfter} />
                        <PrimaryButton title={t('experiments.finish')} onPress={finish} disabled={!canFinish} />
                        {deleteButton}
                    </>
                ) : (
                    <PrimaryButton title={t('experiments.start')} onPress={start} disabled={!canStart} />
                )}
            </ScrollView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    safe: { flex: 1, backgroundColor: colors.background },
    content: { padding: spacing.l, gap: spacing.l, paddingBottom: spacing.xxl },
    field: { gap: spacing.s },
    input: {
        backgroundColor: colors.surfaceAlt,
        color: colors.text,
        borderRadius: radius.m,
        padding: spacing.m,
        borderWidth: 1,
        borderColor: colors.border,
        fontSize: 16,
        minHeight: 72,
        textAlignVertical: 'top',
    },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.s },
    chip: { minHeight: 44, justifyContent: 'center' }, // 11 small targets side by side: meet the 44pt minimum
    section: { marginTop: spacing.m },
});

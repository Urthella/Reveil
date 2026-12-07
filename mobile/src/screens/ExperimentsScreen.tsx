import React, { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import EmptyState from '../components/EmptyState';
import PrimaryButton from '../components/PrimaryButton';
import { useAuth } from '../services/auth';
import { Experiment, experiments, pct } from '../services/experiments';
import { t } from '../services/i18n';
import { colors, radius, spacing, typography } from '../theme';

// 'minor' is never stored: a mis-tap is undone by the intro showing again next time.
type Stage = 'loading' | 'intro' | 'minor' | 'list';

export default function ExperimentsScreen({ navigation }: any) {
    const uid = useAuth().user?.uid ?? '';
    const [stage, setStage] = useState<Stage>('loading');
    const [items, setItems] = useState<Experiment[]>([]);

    const load = useCallback(async () => {
        if (!(await experiments.isAdult(uid))) return setStage('intro');
        setItems(await experiments.list(uid));
        setStage('list');
    }, [uid]);

    useFocusEffect(useCallback(() => { load(); }, [load]));

    const confirmAdult = async () => {
        await experiments.setAdult(uid);
        await load();
    };

    const supportButton = (
        <PrimaryButton
            title={t('experiments.supportLines')}
            tone="tonal"
            size="sm"
            onPress={() => navigation.navigate('Crisis')}
        />
    );

    let body: React.ReactNode = null;
    if (stage === 'intro') {
        body = (
            <>
                <Text style={typography.h1}>{t('experiments.introTitle')}</Text>
                <Text style={typography.body}>{t('experiments.introBody')}</Text>
                <View style={styles.note}>
                    <Text style={[typography.body, { color: colors.text }]}>{t('experiments.notTherapy')}</Text>
                    {supportButton}
                </View>
                <View style={styles.actions}>
                    <PrimaryButton title={t('experiments.adult')} onPress={confirmAdult} />
                    <PrimaryButton title={t('experiments.minor')} tone="ghost" onPress={() => setStage('minor')} />
                </View>
            </>
        );
    } else if (stage === 'minor') {
        body = (
            <>
                <Text style={typography.h1}>{t('experiments.minorTitle')}</Text>
                <Text style={typography.body}>{t('experiments.minorBody')}</Text>
                {supportButton}
            </>
        );
    } else if (stage === 'list' && items.length === 0) {
        body = (
            <EmptyState
                icon="🧪"
                title={t('experiments.emptyTitle')}
                body={t('experiments.emptyBody')}
                ctaLabel={t('experiments.new')}
                onCtaPress={() => navigation.navigate('ExperimentEdit', {})}
            />
        );
    } else if (stage === 'list') {
        const open = items.filter((e) => !e.closedAt).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        const done = items.filter((e) => e.closedAt).sort((a, b) => b.closedAt!.localeCompare(a.closedAt!));
        const row = (e: Experiment) => (
            <Pressable
                key={e.id}
                onPress={() => navigation.navigate('ExperimentEdit', { id: e.id })}
                accessibilityRole="button"
                style={({ pressed }) => [styles.row, pressed ? { opacity: 0.85 } : null]}
            >
                <Text style={typography.bodyStrong} numberOfLines={2}>{e.belief}</Text>
                <Text style={typography.label}>
                    {e.closedAt
                        ? `${pct(e.beliefBefore)} → ${pct(e.beliefAfter ?? e.beliefBefore)}`
                        : `${t('experiments.open')} · ${pct(e.beliefBefore)}`}
                </Text>
            </Pressable>
        );
        body = (
            <>
                <PrimaryButton
                    title={t('experiments.new')}
                    icon="＋"
                    onPress={() => navigation.navigate('ExperimentEdit', {})}
                />
                {open.length > 0 ? (
                    <View style={styles.group}>
                        <Text style={typography.h4}>{t('experiments.open')}</Text>
                        {open.map(row)}
                    </View>
                ) : null}
                {done.length > 0 ? (
                    <View style={styles.group}>
                        <Text style={typography.h4}>{t('experiments.done')}</Text>
                        {done.map(row)}
                    </View>
                ) : null}
            </>
        );
    }

    return (
        <SafeAreaView style={styles.safe} edges={['bottom']}>
            <ScrollView contentContainerStyle={styles.content}>{body}</ScrollView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    safe: { flex: 1, backgroundColor: colors.background },
    content: { padding: spacing.l, gap: spacing.m, paddingBottom: spacing.xxl },
    note: {
        backgroundColor: colors.surfaceAlt,
        borderColor: colors.border,
        borderWidth: 1,
        borderRadius: radius.m,
        padding: spacing.m,
        gap: spacing.m,
        alignItems: 'flex-start',
    },
    actions: { gap: spacing.s, marginTop: spacing.s },
    group: { gap: spacing.s, marginTop: spacing.m },
    row: {
        backgroundColor: colors.surface,
        borderColor: colors.border,
        borderWidth: 1,
        borderRadius: radius.m,
        padding: spacing.m,
        gap: spacing.xs,
    },
});

import React, { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { getLocale, t } from '../services/i18n';
import { colors, radius, spacing, typography } from '../theme';

export type GlossaryKey =
    | 'streak'
    | 'freeze'
    | 'consistency'
    | 'withdrawal'
    | 'craving'
    | 'milestone';

interface Props {
    term: GlossaryKey;
    /** Optional inline label; if omitted, only the ⓘ icon is rendered. */
    label?: string;
}

/** Tappable ⓘ next to a domain term. Opens a centered modal explaining the
 * concept in plain language (TR + EN). Used inline next to "streak", "freeze",
 * "craving", etc. so non-expert users — especially in the recovery flow —
 * understand the vocabulary without leaving context. */
export default function GlossaryTerm({ term, label }: Props) {
    const [open, setOpen] = useState(false);
    const tr = getLocale() === 'tr';
    const title = t(`glossary.${term}.title`);
    const body = t(`glossary.${term}.body`);

    return (
        <>
            {label ? (
                <Pressable
                    onPress={() => setOpen(true)}
                    style={styles.inlineRow}
                    accessibilityRole="button"
                    accessibilityLabel={`${label} — ${tr ? 'açıklama' : 'glossary entry'}`}
                >
                    <Text style={[typography.caption, styles.label]}>{label}</Text>
                    <Text style={styles.icon}>ⓘ</Text>
                </Pressable>
            ) : (
                <Pressable
                    onPress={() => setOpen(true)}
                    hitSlop={8}
                    accessibilityRole="button"
                    accessibilityLabel={`${title} — ${tr ? 'açıklama' : 'glossary entry'}`}
                >
                    <Text style={styles.icon}>ⓘ</Text>
                </Pressable>
            )}
            <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
                <Pressable style={styles.backdrop} onPress={() => setOpen(false)}>
                    <View style={styles.card} onStartShouldSetResponder={() => true}>
                        <Text style={typography.h2}>{title}</Text>
                        <Text style={[typography.body, { marginTop: spacing.s }]}>{body}</Text>
                        <Pressable
                            onPress={() => setOpen(false)}
                            style={styles.closeBtn}
                            accessibilityRole="button"
                            accessibilityLabel={tr ? 'Kapat' : 'Close'}
                        >
                            <Text style={[typography.button, { color: colors.primary }]}>
                                {tr ? 'Kapat' : 'Close'}
                            </Text>
                        </Pressable>
                    </View>
                </Pressable>
            </Modal>
        </>
    );
}

const styles = StyleSheet.create({
    inlineRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
    label: { textDecorationLine: 'underline', textDecorationStyle: 'dotted' as any },
    icon: { color: colors.primary, fontSize: 14 },
    backdrop: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.6)',
        justifyContent: 'center',
        alignItems: 'center',
        padding: spacing.l,
    },
    card: {
        width: '100%',
        maxWidth: 420,
        backgroundColor: colors.surface,
        padding: spacing.xl,
        borderRadius: radius.l,
        borderWidth: 1,
        borderColor: colors.border,
    },
    closeBtn: { marginTop: spacing.l, alignSelf: 'flex-end' },
});

import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { getLocale } from '../services/i18n';
import { hapticTap } from '../services/haptics';
import { colors, radius, spacing, typography } from '../theme';

/** Hand-curated bilingual quotes mixing behavioral science authors, recovery
 * literature, and motivational coaches. Source-attributed to keep claims
 * honest — no fake citations. Tag indicates intent so we can later target
 * (e.g. show "recovery" quotes when a recovery habit is active). */
interface Quote {
    en: string;
    tr: string;
    author: string;
    tag: 'habit' | 'recovery' | 'general';
}

const QUOTES: Quote[] = [
    {
        en: 'You do not rise to the level of your goals. You fall to the level of your systems.',
        tr: 'Hedeflerin seviyesine yükselmezsin. Sistemlerinin seviyesine düşersin.',
        author: 'James Clear',
        tag: 'habit',
    },
    {
        en: 'Every action you take is a vote for the type of person you wish to become.',
        tr: 'Her eylem, olmak istediğin kişi türü için verilmiş bir oydur.',
        author: 'James Clear',
        tag: 'habit',
    },
    {
        en: 'The cave you fear to enter holds the treasure you seek.',
        tr: 'Girmekten korktuğun mağara, aradığın hazineyi saklar.',
        author: 'Joseph Campbell',
        tag: 'general',
    },
    {
        en: 'Recovery is not a destination but a daily practice.',
        tr: 'İyileşme bir varış noktası değil, günlük bir pratiktir.',
        author: 'Recovery Dharma',
        tag: 'recovery',
    },
    {
        en: 'Between stimulus and response there is a space. In that space is our power to choose our response.',
        tr: 'Uyaran ile tepki arasında bir boşluk vardır. O boşlukta tepkimizi seçme gücümüz yatar.',
        author: 'Viktor Frankl',
        tag: 'recovery',
    },
    {
        en: "Small habits don't add up. They compound.",
        tr: 'Küçük alışkanlıklar toplanmaz. Bileşik faiz gibi büyür.',
        author: 'James Clear',
        tag: 'habit',
    },
    {
        en: 'You cannot escape the responsibility of tomorrow by evading it today.',
        tr: 'Yarının sorumluluğundan, bugün kaçarak kurtulamazsın.',
        author: 'Abraham Lincoln',
        tag: 'general',
    },
    {
        en: 'The wound is the place where the light enters you.',
        tr: 'Yara, ışığın sana girdiği yerdir.',
        author: 'Rumi',
        tag: 'recovery',
    },
    {
        en: 'Motivation is what gets you started. Habit is what keeps you going.',
        tr: 'Motivasyon başlatır. Alışkanlık ise devam ettirir.',
        author: 'Jim Rohn',
        tag: 'habit',
    },
    {
        en: "You don't have to see the whole staircase, just take the first step.",
        tr: 'Bütün merdiveni görmek zorunda değilsin, sadece ilk adımı at.',
        author: 'Martin Luther King Jr.',
        tag: 'general',
    },
];

interface Props {
    /** When true, biases the first shown quote toward recovery-tagged entries. */
    recoveryFocus?: boolean;
}

/** Rotating motivational quote card. Tap to advance to the next quote.
 * Stays in-memory (no AsyncStorage) so it always feels fresh after a reload. */
export default function MotivationCard({ recoveryFocus }: Props) {
    const tr = getLocale() === 'tr';
    // Seed: when recovery is in scope, start with a recovery quote.
    const seedIndex = useMemo(() => {
        if (recoveryFocus) {
            const recoveryIdxs = QUOTES.map((q, i) => (q.tag === 'recovery' ? i : -1)).filter((i) => i >= 0);
            return recoveryIdxs[Math.floor(Math.random() * recoveryIdxs.length)];
        }
        return Math.floor(Math.random() * QUOTES.length);
    }, [recoveryFocus]);

    const [index, setIndex] = useState(seedIndex);
    const quote = QUOTES[index];

    const next = () => {
        hapticTap();
        setIndex((i) => (i + 1) % QUOTES.length);
    };

    return (
        <Pressable
            onPress={next}
            accessibilityRole="button"
            accessibilityLabel={tr ? 'Sonraki söz' : 'Next quote'}
            accessibilityHint={tr ? 'Dokun, başka bir söz görünür' : 'Tap to see a different quote'}
            style={styles.card}
        >
            <View style={styles.row}>
                <Text style={styles.icon}>💭</Text>
                <Text style={typography.caption}>
                    {tr ? 'Günün notu — dokun, değişsin' : 'Note for today — tap to rotate'}
                </Text>
            </View>
            <Text style={styles.quote}>"{tr ? quote.tr : quote.en}"</Text>
            <Text style={[typography.caption, styles.author]}>— {quote.author}</Text>
        </Pressable>
    );
}

const styles = StyleSheet.create({
    card: {
        backgroundColor: colors.surfaceAlt,
        borderRadius: radius.l,
        borderWidth: 1,
        borderColor: colors.border,
        padding: spacing.l,
        gap: spacing.s,
    },
    row: { flexDirection: 'row', alignItems: 'center', gap: spacing.s },
    icon: { fontSize: 22 },
    quote: {
        ...typography.body,
        color: colors.text,
        fontStyle: 'italic',
        lineHeight: 22,
    },
    author: { textAlign: 'right' },
});

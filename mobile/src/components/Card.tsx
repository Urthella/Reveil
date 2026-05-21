import React from 'react';
import { StyleSheet, View, ViewStyle } from 'react-native';
import { colors, elevation as elev, radius, spacing } from '../theme';
import { densityScale, useDensity } from '../services/density';

export type CardTone = 'default' | 'accent' | 'success' | 'warning' | 'danger' | 'flat';
export type CardElevation = 'none' | 'sm' | 'md';

interface Props {
    children: React.ReactNode;
    style?: ViewStyle;
    /** Visual emphasis. `accent` adds a left primary stripe, `success/warning/danger`
     * paint a soft semantic background. `flat` removes the border for low-emphasis
     * stacks (settings rows). */
    tone?: CardTone;
    /** Native shadow. `md` is the new default — gentle lift that reads as "calm". */
    elevation?: CardElevation;
    /** Spacing override. Defaults to `m` × density. Pass `'none'` for edge-to-edge media. */
    pad?: 'none' | 's' | 'm' | 'l';
}

export default function Card({ children, style, tone = 'default', elevation = 'md', pad = 'm' }: Props) {
    const density = useDensity();
    const scale = densityScale(density);
    const padPx = pad === 'none' ? 0 : Math.round(spacing[pad] * scale);

    return (
        <View
            style={[
                styles.card,
                toneStyle(tone),
                elev[elevation],
                { padding: padPx },
                style,
            ]}
        >
            {tone === 'accent' ? <View style={styles.accentStripe} /> : null}
            {children}
        </View>
    );
}

function toneStyle(tone: CardTone): ViewStyle {
    switch (tone) {
        case 'accent':  return { backgroundColor: colors.surface, borderColor: colors.borderSubtle };
        case 'success': return { backgroundColor: colors.successSoft, borderColor: colors.success };
        case 'warning': return { backgroundColor: colors.warningSoft, borderColor: colors.warning };
        case 'danger':  return { backgroundColor: colors.errorSoft,   borderColor: colors.error   };
        case 'flat':    return { backgroundColor: colors.surface,     borderWidth: 0 };
        default:        return { backgroundColor: colors.surface,     borderColor: colors.border  };
    }
}

const styles = StyleSheet.create({
    card: {
        borderRadius: radius.l,
        borderWidth: 1,
        overflow: 'hidden',
        position: 'relative',
    },
    accentStripe: {
        position: 'absolute',
        left: 0, top: 0, bottom: 0,
        width: 3,
        backgroundColor: colors.primary,
    },
});

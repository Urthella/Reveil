import { Platform } from 'react-native';
import { darkPalette, lightPalette, Palette } from './palettes';
import { FONTS } from './fonts';

/** Mutable colors object. 31 files do `import { colors } from '../theme'`
 * and reference `colors.background` etc. from inside StyleSheet.create —
 * which evaluates once at module load. To support runtime theme changes
 * without rewriting every screen, we mutate the same object reference and
 * trigger a single app-level re-mount via the `themeKey` listener. */
export const colors: Palette = { ...darkPalette };

export type ThemeMode = 'light' | 'dark';

let active: ThemeMode = 'dark';

export function getActiveMode(): ThemeMode {
    return active;
}

/** Replace every color field in the shared `colors` object AND (best-effort)
 * propagate into the typography snapshot. React Native freezes StyleSheet-
 * adjacent objects in __DEV__, so the typography mutation may throw — in
 * that case we swallow it; the next app start picks up the new palette
 * cleanly because the saved preference is applied before module init. */
export function applyTheme(mode: ThemeMode): void {
    const next = mode === 'light' ? lightPalette : darkPalette;
    try { Object.assign(colors, next); } catch { /* frozen — see below */ }
    active = mode;
    try {
        typography.display.color = colors.text;
        typography.h1.color = colors.text;
        typography.h2.color = colors.text;
        typography.h3.color = colors.text;
        typography.h4.color = colors.text;
        typography.body.color = colors.textSecondary;
        typography.bodyStrong.color = colors.text;
        typography.label.color = colors.textSecondary;
        typography.caption.color = colors.textMuted;
        typography.micro.color = colors.textMuted;
        typography.button.color = colors.text;
        typography.overline.color = colors.textMuted;
    } catch {
        // typography or colors object is frozen by RN dev tooling.
        // Theme will fully apply on next app launch (preference already saved).
    }
}

/** 4pt grid. xs/s/m/l/xl/xxl preserved for backward compatibility, plus
 * `xxs` for fine-grained spacing inside chips/labels. */
export const spacing = {
    xxs: 2,
    xs: 4,
    s: 8,
    m: 16,
    l: 24,
    xl: 32,
    xxl: 48,
};

/** Border radius scale. `s/m/l` preserved; `xl` is for hero / sheet
 * surfaces, `pill` for fully-rounded buttons and tab indicators. */
export const radius = {
    xs: 4,
    s: 8,
    m: 14,
    l: 20,
    xl: 28,
    pill: 999,
};

/** Native shadow / elevation scale. iOS uses shadow*; Android uses
 * elevation. Each level returns a self-contained style object that can
 * be spread into any View. Tuned to read as "soft, calm" rather than
 * "harsh material card" — recovery context favors gentle depth. */
function shadow(level: 0 | 1 | 2 | 3): any {
    if (level === 0) return {};
    const presets = {
        1: { opacity: 0.08, radius: 4,  offsetY: 1, elevation: 1 },
        2: { opacity: 0.12, radius: 12, offsetY: 4, elevation: 3 },
        3: { opacity: 0.18, radius: 24, offsetY: 8, elevation: 6 },
    } as const;
    const p = presets[level];
    if (Platform.OS === 'android') {
        return { elevation: p.elevation };
    }
    return {
        shadowColor: '#0B0B12',
        shadowOpacity: p.opacity,
        shadowRadius: p.radius,
        shadowOffset: { width: 0, height: p.offsetY },
    };
}

export const elevation = {
    none: shadow(0),
    sm: shadow(1),
    md: shadow(2),
    lg: shadow(3),
};

/** Motion tokens. 200ms feels responsive on mobile; 320ms is the
 * comfortable upper bound before the user perceives lag. `gentle`
 * is for ambient (mood, mount) animations; `quick` is for taps. */
export const motion = {
    quick: 160,
    base: 220,
    gentle: 320,
    /** Stagger between sibling animations (cards entering, list items). */
    stagger: 60,
};

/** Hero / accent gradient stops. We don't ship expo-linear-gradient,
 * so consumers fake a gradient by layering a stack of three semi-
 * transparent surfaces — or use these as solid fallbacks. */
export const gradients = {
    /** Brand violet → indigo. Top-to-bottom on the hero card. */
    sunrise: ['#8B83FF', '#6C63FF', '#4A43D6'] as const,
    /** Wellness green → mint. For the "All caught up today" affirmative state. */
    bloom:   ['#34D399', '#10B981', '#059669'] as const,
    /** Lavender → primary. Soft secondary accent. */
    aurora:  ['#C4B5FD', '#A78BFA', '#8B83FF'] as const,
};

/** Typography scale. Lora serif for headings/display (recovery-warm,
 * grounded), Raleway sans for body/labels/captions (calm rhythm, great
 * at small sizes). Font weights are baked into the fontFamily name —
 * React Native ignores `fontWeight` when a custom `fontFamily` is set,
 * so the font key itself encodes the weight.
 *
 * If fonts haven't loaded yet (App.tsx gates render on useFonts), the
 * native System font is used and the layout still works. */
export const typography = {
    display:    { fontSize: 40, fontFamily: FONTS.headingBold,    letterSpacing: -0.5, color: colors.text },
    h1:         { fontSize: 28, fontFamily: FONTS.headingBold,    letterSpacing: -0.3, color: colors.text },
    h2:         { fontSize: 22, fontFamily: FONTS.headingBold,    letterSpacing: -0.2, color: colors.text },
    h3:         { fontSize: 18, fontFamily: FONTS.headingMedium,                       color: colors.text },
    h4:         { fontSize: 16, fontFamily: FONTS.headingMedium,                       color: colors.text },
    body:       { fontSize: 16, fontFamily: FONTS.bodyRegular,    lineHeight: 24,      color: colors.textSecondary },
    bodyStrong: { fontSize: 16, fontFamily: FONTS.bodySemibold,   lineHeight: 24,      color: colors.text },
    label:      { fontSize: 14, fontFamily: FONTS.bodyMedium,                          color: colors.textSecondary },
    caption:    { fontSize: 13, fontFamily: FONTS.bodyRegular,                         color: colors.textMuted },
    micro:      { fontSize: 11, fontFamily: FONTS.bodySemibold,                        color: colors.textMuted },
    button:     { fontSize: 16, fontFamily: FONTS.bodySemibold,   letterSpacing: 0.1,  color: colors.text },
    overline:   { fontSize: 11, fontFamily: FONTS.bodyBold,       letterSpacing: 1.2,  textTransform: 'uppercase' as const, color: colors.textMuted },
};

export const theme = {
    colors,
    typography,
    spacing,
    radius,
    elevation,
    motion,
    gradients,
    get dark() { return active === 'dark'; },
};

export { darkPalette, lightPalette };
export type { Palette };

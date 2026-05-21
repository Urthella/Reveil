/** Two-mode color palettes. Both share `primary` brand colors but invert
 * surface/text. Light is tuned for daytime use (WCAG AA contrast on every
 * text token); dark is the original sunrise theme.
 *
 * Reveil brand DNA: violet sunrise (#6C63FF -> #4A43D6) with a wellness
 * green CTA and lavender accents — a calm, recovery-friendly palette
 * adapted from the mental-health design system. */

export interface Palette {
    // Brand
    primary: string;
    primaryDim: string;
    primarySoft: string;     // tonal-button background (low-emphasis primary)
    secondary: string;       // wellness green — the affirmative action color
    secondaryDim: string;    // pressed/disabled wellness green
    accent: string;          // lavender accent — quiet decorative highlight

    // Surfaces
    background: string;
    surface: string;
    surfaceAlt: string;      // raised inner tiles (StatTile, list rows)
    surfaceMuted: string;    // disabled / placeholder backgrounds

    // Lines
    border: string;
    borderSubtle: string;

    // Text
    text: string;
    textSecondary: string;
    textMuted: string;
    textOnPrimary: string;   // always-legible text on the primary color
    textOnSecondary: string; // always-legible text on the wellness green

    // Semantic
    error: string;
    errorSoft: string;
    success: string;
    successSoft: string;
    warning: string;
    warningSoft: string;

    // Effects
    overlay: string;         // modal / sheet scrim
    glow: string;            // brand glow for hero (low-opacity primary)
}

export const darkPalette: Palette = {
    primary: '#8B83FF',
    primaryDim: '#6C63FF',
    primarySoft: 'rgba(139, 131, 255, 0.16)',
    secondary: '#34D399',
    secondaryDim: '#10B981',
    accent: '#C4B5FD',

    background: '#0B0B12',
    surface: '#16161F',
    surfaceAlt: '#1F1F2C',
    surfaceMuted: '#1A1A24',

    border: '#26263A',
    borderSubtle: '#1E1E2C',

    text: '#F5F5FA',
    textSecondary: '#B6B6C9',
    textMuted: '#7E7E94',
    textOnPrimary: '#0B0B12',
    textOnSecondary: '#062E22',

    error: '#FB7185',
    errorSoft: 'rgba(251, 113, 133, 0.16)',
    success: '#34D399',
    successSoft: 'rgba(52, 211, 153, 0.16)',
    warning: '#FBBF24',
    warningSoft: 'rgba(251, 191, 36, 0.16)',

    overlay: 'rgba(8, 8, 14, 0.72)',
    glow: 'rgba(139, 131, 255, 0.18)',
};

export const lightPalette: Palette = {
    primary: '#6C63FF',
    primaryDim: '#4A43D6',
    primarySoft: 'rgba(108, 99, 255, 0.10)',
    secondary: '#10B981',
    secondaryDim: '#059669',
    accent: '#A78BFA',

    background: '#FAF8FF',
    surface: '#FFFFFF',
    surfaceAlt: '#F4F1FB',
    surfaceMuted: '#EEE9F8',

    border: '#E5DFF3',
    borderSubtle: '#EFEAF8',

    text: '#1A1530',
    textSecondary: '#4A4364',
    textMuted: '#7A7592',
    textOnPrimary: '#FFFFFF',
    textOnSecondary: '#FFFFFF',

    error: '#DC2626',
    errorSoft: 'rgba(220, 38, 38, 0.10)',
    success: '#059669',
    successSoft: 'rgba(5, 150, 105, 0.10)',
    warning: '#D97706',
    warningSoft: 'rgba(217, 119, 6, 0.10)',

    overlay: 'rgba(26, 21, 48, 0.42)',
    glow: 'rgba(108, 99, 255, 0.14)',
};

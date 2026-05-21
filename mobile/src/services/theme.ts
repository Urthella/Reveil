import { useEffect, useState } from 'react';
import { Appearance } from 'react-native';
import { applyTheme, getActiveMode, ThemeMode } from '../theme';
import { prefs } from './preferences';

export type ThemePreference = 'light' | 'dark' | 'system';

let preference: ThemePreference = 'system';
let systemMode: ThemeMode = 'dark';
const listeners = new Set<(mode: ThemeMode, pref: ThemePreference) => void>();

/** Read Appearance.getColorScheme(), which can return null on Android cold
 * boot before the OS has propagated the night-mode state. If null, wait up
 * to 200ms for the first change-listener event before falling back to dark.
 * Without this, components captured in the null window all snapshot dark
 * even when the OS is actually in light mode, and we get a mixed render. */
async function readSystemMode(): Promise<ThemeMode> {
    let scheme = Appearance.getColorScheme();
    if (scheme == null) {
        scheme = await new Promise<'light' | 'dark' | null>((resolve) => {
            const sub = Appearance.addChangeListener(({ colorScheme }) => {
                sub.remove();
                resolve(colorScheme ?? null);
            });
            setTimeout(() => { sub.remove(); resolve(null); }, 200);
        });
    }
    return scheme === 'light' ? 'light' : 'dark';
}

function resolveMode(pref: ThemePreference): ThemeMode {
    if (pref === 'light' || pref === 'dark') return pref;
    return systemMode;
}

/** Read the saved preference from AsyncStorage and apply it BEFORE the
 * first React render. Must be awaited from App.tsx top-level so typography
 * is captured with the correct palette. */
export async function initTheme(): Promise<void> {
    const saved = await prefs.getTheme();
    preference = saved;
    if (saved === 'system') {
        // Lock in the system mode synchronously before any screen modules
        // load — see readSystemMode() comment for the null-race rationale.
        systemMode = await readSystemMode();
    }
    const mode = resolveMode(saved);
    applyTheme(mode);
}

export function getThemePreference(): ThemePreference {
    return preference;
}

export function getThemeMode(): ThemeMode {
    return getActiveMode();
}

/** Persist a new preference and apply it immediately. Note: existing
 * StyleSheet.create snapshots will not update until React unmounts and
 * remounts the tree — see App.tsx for the key-based remount. */
export async function setThemePreference(pref: ThemePreference): Promise<void> {
    preference = pref;
    await prefs.setTheme(pref);
    const mode = resolveMode(pref);
    applyTheme(mode);
    listeners.forEach((cb) => cb(mode, pref));
}

export function subscribeTheme(cb: (mode: ThemeMode, pref: ThemePreference) => void): () => void {
    listeners.add(cb);
    return () => { listeners.delete(cb); };
}

/** React hook returning the current preference and a stable setter. */
export function useThemePreference(): [ThemePreference, (next: ThemePreference) => Promise<void>] {
    const [pref, setPref] = useState<ThemePreference>(preference);
    useEffect(() => {
        const cb = (_mode: ThemeMode, p: ThemePreference) => setPref(p);
        listeners.add(cb);
        return () => { listeners.delete(cb); };
    }, []);
    return [pref, setThemePreference];
}

/** React to OS dark/light changes when the user picked 'system'. */
Appearance.addChangeListener(({ colorScheme }) => {
    if (preference !== 'system') return;
    const mode: ThemeMode = colorScheme === 'light' ? 'light' : 'dark';
    systemMode = mode;
    applyTheme(mode);
    listeners.forEach((cb) => cb(mode, preference));
});

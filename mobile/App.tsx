import React, { Suspense, useEffect, useState } from 'react';
import { LogBox } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import SplashLoader from './src/components/SplashLoader';

// Suppress known Expo Go SDK 54 + intentional require-cycle warnings so the
// red error overlay doesn't appear during the demo. These are expected:
// - expo-notifications native push was dropped from Expo Go in SDK 53; we
//   fall back to in-app reminders. Production EAS build restores it.
// - Require cycle (AppNavigator → RemindersScreen → notifications) is an
//   intentional navigationRef deep-link import — non-blocking, RN allows it.
// - AsyncStorage 4s init timeout (see init withTimeout) when Expo Go's native
//   module is slow on first launch; we proceed with defaults.
LogBox.ignoreLogs([
  'expo-notifications:',
  '`expo-notifications`',
  'Require cycle:',
  '[init theme]',
  '[init locale]',
  '[init density]',
  '[init onboarded]',
  '[init reset onboarding]',
  '[init reset tour]',
]);
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
import { fontMap } from './src/theme/fonts';
import { initLocale } from './src/services/i18n';
import { initDensity } from './src/services/density';
import { initTheme, subscribeTheme, getThemeMode } from './src/services/theme';
import { initSentry } from './src/services/sentry';
import { prefs } from './src/services/preferences';
import { setupNotificationDeepLinking } from './src/services/notifications';

// React.lazy defers the import of RootShell — which transitively pulls in
// every screen — until AFTER initTheme() has mutated the shared `colors`
// object. Without this, screens' StyleSheet.create() blocks capture the
// initial dark palette regardless of the user's saved Light preference.
const RootShell = React.lazy(() => import('./src/RootShell'));

export default function App() {
  // Lora + Raleway from @expo-google-fonts. Falls back to System until
  // loaded — typography style objects reference these by string name, so
  // we MUST gate the first render on `fontsLoaded` to avoid the RN
  // "fontFamily not found" warning chain on screen mount.
  const [fontsLoaded] = useFonts(fontMap());
  const [ready, setReady] = useState(false);
  const [hasOnboarded, setHasOnboarded] = useState(false);
  // themeKey forces the entire navigation tree to remount when the user
  // switches Light/Dark/System at runtime. Cold-boot light/dark is handled
  // by the React.lazy(RootShell) gate below — screens are imported only
  // after initTheme() has applied the saved palette.
  const [themeKey, setThemeKey] = useState(0);
  const [mode, setMode] = useState<'light' | 'dark'>('dark');

  useEffect(() => {
    initSentry();
    // Each init step gets its own 4-second escape hatch — if AsyncStorage or
    // the native locale module hangs (intermittent on first Expo Go boot),
    // we proceed with defaults instead of stranding the user on splash.
    const withTimeout = <T,>(p: Promise<T>, label: string, ms = 4000): Promise<T | undefined> =>
      Promise.race([
        p.catch((err) => { console.warn(`[init ${label}] failed:`, err?.message); return undefined as any; }),
        new Promise<undefined>((resolve) => setTimeout(() => {
          console.warn(`[init ${label}] timed out after ${ms}ms — continuing with defaults`);
          resolve(undefined);
        }, ms)),
      ]);

    (async () => {
      // initTheme MUST run before RootShell is required — typography snapshots
      // colors.text on module load, so the saved palette has to be in place
      // before any screen evaluates StyleSheet.create.
      await withTimeout(initTheme(), 'theme');
      await Promise.all([
        withTimeout(initLocale(), 'locale'),
        withTimeout(initDensity(), 'density'),
      ]);
      setMode(getThemeMode());

      // Demo mode: clear the "seen" flags on every boot so the jury watches
      // the full Onboarding (with tone quiz) + 3-step App Tour every run.
      // Default ON for this build. Set EXPO_PUBLIC_DEMO_RESET=false to
      // disable when shipping to real users — guard the writes themselves
      // with a timeout so a hanging AsyncStorage can't strand the splash.
      const demoReset = (process.env as any).EXPO_PUBLIC_DEMO_RESET !== 'false';
      if (demoReset) {
        await Promise.all([
          withTimeout(prefs.setOnboarded(false), 'reset onboarding', 1500),
          withTimeout(prefs.setTourCompleted(false), 'reset tour', 1500),
        ]);
        setHasOnboarded(false);
      } else {
        const onboarded = await withTimeout(prefs.hasOnboarded(), 'onboarded');
        setHasOnboarded(!!onboarded);
      }
      setReady(true);
    })();
    const unsubTheme = subscribeTheme((next) => {
      setMode(next);
      setThemeKey((k) => k + 1);
    });
    const unsubNotif = setupNotificationDeepLinking();
    return () => {
      unsubTheme();
      if (unsubNotif) unsubNotif();
    };
  }, []);

  // Hold the splash for both the bootstrap pipeline AND the font load so
  // the very first text the user sees is already Lora/Raleway — no FOUT.
  if (!ready || !fontsLoaded) {
    return <SplashLoader />;
  }

  return (
    <SafeAreaProvider key={themeKey}>
      <StatusBar style={mode === 'light' ? 'dark' : 'light'} />
      <Suspense fallback={<SplashLoader />}>
        <RootShell initialRoute={hasOnboarded ? 'Login' : 'Onboarding'} />
      </Suspense>
    </SafeAreaProvider>
  );
}

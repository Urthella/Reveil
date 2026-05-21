import React, { useEffect } from 'react';
import AppNavigator from './navigation/AppNavigator';
import OfflineBanner from './components/OfflineBanner';
import Toast from './components/Toast';
import { AuthProvider, useAuth, registerTokenProvider } from './services/auth';

/** RootShell — separated from App.tsx so its module body (which transitively
 * imports every screen) doesn't evaluate until after `initTheme()` has
 * mutated the shared `colors` object. Cold-boot honoring of a saved Light
 * preference relies on this: screens call `StyleSheet.create({ bg: colors.X })`
 * at module load and snapshot the value, so the load order matters.
 *
 * App.tsx wraps this in React.lazy() + Suspense so the module is only
 * required after the bootstrap pipeline completes. */
interface Props {
    initialRoute: 'Onboarding' | 'Login';
}

function TokenBridge({ children }: { children: React.ReactNode }) {
    const { getToken } = useAuth();
    useEffect(() => {
        registerTokenProvider(getToken);
    }, [getToken]);
    return <>{children}</>;
}

export default function RootShell({ initialRoute }: Props) {
    return (
        <AuthProvider>
            <TokenBridge>
                <OfflineBanner />
                <AppNavigator initialRoute={initialRoute} />
                <Toast />
            </TokenBridge>
        </AuthProvider>
    );
}

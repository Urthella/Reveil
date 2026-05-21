import React, { useEffect, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import PrimaryButton from '../components/PrimaryButton';
import SocialSignInButtons from '../components/SocialSignInButtons';
import { isGoogleSignInAvailable, isAppleSignInAvailable } from '../services/social-auth';
import { authService } from '../services/api';
import { useAuth } from '../services/auth';
import { getLocale, t } from '../services/i18n';
import { colors, radius, spacing, typography } from '../theme';

export default function LoginScreen({ navigation }: any) {
    const { signIn, signUp, sendPasswordReset, user, initializing, mock } = useAuth();
    const [email, setEmail] = useState('demo@reveil.app');
    const [password, setPassword] = useState('reveil-demo-1');
    const [mode, setMode] = useState<'signin' | 'signup'>('signin');
    const [loading, setLoading] = useState(false);
    const tr = getLocale() === 'tr';

    useEffect(() => {
        // If Firebase already restored a session, jump straight to the dashboard.
        if (!initializing && user) navigation.replace('Main');
    }, [user, initializing, navigation]);

    const submit = async () => {
        setLoading(true);
        try {
            if (mode === 'signup') {
                await signUp(email.trim(), password);
            } else {
                await signIn(email.trim(), password);
            }
            // Make sure the backend has a row for this user before we continue.
            try { await authService.syncUser(); } catch { /* backend optional in dev */ }
            navigation.replace('Main');
        } catch (err: any) {
            Alert.alert(tr ? 'Giriş başarısız' : 'Sign-in failed', err?.message ?? 'Unknown error.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <SafeAreaView style={styles.safe}>
            <KeyboardAvoidingView
                style={{ flex: 1 }}
                behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            >
                <ScrollView
                    contentContainerStyle={styles.scroll}
                    keyboardShouldPersistTaps="handled"
                    showsVerticalScrollIndicator={false}
                >
                    {/* Brand mark */}
                    <View style={styles.brandRow}>
                        <View style={styles.brandMark}>
                            <Text style={styles.brandGlyph}>☀</Text>
                        </View>
                        <View>
                            <Text style={styles.brand}>Reveil</Text>
                            <Text style={styles.tagline}>
                                {tr ? 'Alışkanlıklarına uyan.' : 'Wake up to your habits.'}
                            </Text>
                        </View>
                    </View>

                    <Text style={[typography.body, styles.subtitle]}>{t('login.subtitle')}</Text>

                    {/* Form */}
                    <View style={styles.form}>
                        <View style={styles.field}>
                            <Text style={typography.label}>{t('login.email')}</Text>
                            <TextInput
                                style={styles.input}
                                value={email}
                                onChangeText={setEmail}
                                autoCapitalize="none"
                                keyboardType="email-address"
                                placeholder="you@example.com"
                                placeholderTextColor={colors.textMuted}
                                accessibilityLabel={t('login.email')}
                            />
                        </View>
                        <View style={styles.field}>
                            <Text style={typography.label}>{t('login.password')}</Text>
                            <TextInput
                                style={styles.input}
                                value={password}
                                onChangeText={setPassword}
                                secureTextEntry
                                placeholder={t('login.password')}
                                placeholderTextColor={colors.textMuted}
                                accessibilityLabel={t('login.password')}
                            />
                        </View>

                        <PrimaryButton
                            title={mode === 'signin' ? t('login.signin') : t('login.signup')}
                            tone="primary"
                            size="lg"
                            onPress={submit}
                            loading={loading}
                            style={{ marginTop: spacing.s }}
                        />

                        <View style={styles.linkRow}>
                            <PrimaryButton
                                title={mode === 'signin' ? t('login.toggleToSignup') : t('login.toggleToSignin')}
                                tone="ghost"
                                size="sm"
                                onPress={() => setMode((m) => (m === 'signin' ? 'signup' : 'signin'))}
                                style={{ flex: 1 }}
                            />
                            {mode === 'signin' ? (
                                <PrimaryButton
                                    title={t('login.forgot')}
                                    tone="ghost"
                                    size="sm"
                                    onPress={async () => {
                                        if (!email.trim()) {
                                            Alert.alert(t('common.error'), t('login.forgotPrompt'));
                                            return;
                                        }
                                        try {
                                            await sendPasswordReset(email.trim());
                                            Alert.alert(t('login.resetSentTitle'), t('login.resetSentBody'));
                                        } catch (err: any) {
                                            Alert.alert(t('common.error'), err?.message ?? 'Failed.');
                                        }
                                    }}
                                    style={{ flex: 1 }}
                                />
                            ) : null}
                        </View>
                    </View>

                    {/* Divider */}
                    <View style={styles.divider}>
                        <View style={styles.dividerLine} />
                        <Text style={[typography.micro, styles.dividerText]}>
                            {tr ? 'YA DA' : 'OR'}
                        </Text>
                        <View style={styles.dividerLine} />
                    </View>

                    {/* Alternative entry points */}
                    <View style={{ gap: spacing.s }}>
                        <PrimaryButton
                            title={t('login.demo')}
                            icon="🪄"
                            tone="tonal"
                            size="md"
                            accessibilityHint="Skip sign-in and try Reveil with seeded data."
                            onPress={async () => {
                                setLoading(true);
                                try {
                                    try { await signIn('demo@reveil.app', 'demo'); } catch { /* mock mode handles it */ }
                                    try { await authService.syncUser(); } catch { /* offline ok */ }
                                    navigation.replace('Main');
                                } finally {
                                    setLoading(false);
                                }
                            }}
                        />
                        {(isGoogleSignInAvailable() || isAppleSignInAvailable()) ? (
                            <SocialSignInButtons
                                onSignedIn={async () => {
                                    try { await authService.syncUser(); } catch { /* backend optional */ }
                                    navigation.replace('Main');
                                }}
                            />
                        ) : null}
                    </View>

                    <Text style={styles.note}>
                        {mock
                            ? (tr
                                ? 'Mock auth aktif (Firebase ayarlı değil). Gerçek giriş için EXPO_PUBLIC_FIREBASE_* ayarla.'
                                : 'Mock auth (no Firebase config detected). Set EXPO_PUBLIC_FIREBASE_* to enable real sign-in.')
                            : (tr
                                ? 'Firebase ile kimliklendirildi. Token\'lar her istekte backend\'e gönderilir.'
                                : 'Authenticated via Firebase. Tokens are sent to the backend per request.')}
                    </Text>
                </ScrollView>
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
}

const BRAND_MARK = 56;
const styles = StyleSheet.create({
    safe: { flex: 1, backgroundColor: colors.background },
    scroll: {
        flexGrow: 1,
        padding: spacing.l,
        justifyContent: 'center',
        gap: spacing.s,
    },

    brandRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.m,
        marginBottom: spacing.s,
    },
    brandMark: {
        width: BRAND_MARK,
        height: BRAND_MARK,
        borderRadius: radius.l,
        backgroundColor: colors.primary,
        alignItems: 'center',
        justifyContent: 'center',
    },
    brandGlyph: { fontSize: 28, color: '#FFFFFF' },
    brand: {
        ...typography.display,
        fontSize: 40,
        color: colors.primary,
        lineHeight: 44,
    },
    tagline: {
        ...typography.label,
        color: colors.textSecondary,
        marginTop: 2,
    },

    subtitle: {
        marginBottom: spacing.l,
    },

    form: { gap: spacing.s },
    field: { gap: spacing.xxs },
    input: {
        backgroundColor: colors.surface,
        color: colors.text,
        borderRadius: radius.m,
        padding: spacing.m,
        borderWidth: 1,
        borderColor: colors.border,
        fontSize: 16,
    },

    linkRow: {
        flexDirection: 'row',
        gap: spacing.s,
        marginTop: spacing.xs,
    },

    divider: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.m,
        marginVertical: spacing.l,
    },
    dividerLine: {
        flex: 1,
        height: StyleSheet.hairlineWidth,
        backgroundColor: colors.border,
    },
    dividerText: {
        letterSpacing: 2,
    },

    note: {
        ...typography.caption,
        marginTop: spacing.l,
        textAlign: 'center',
    },
});

import AsyncStorage from '@react-native-async-storage/async-storage';

const KEYS = {
    onboarded: 'reveil:onboarded',
    locale: 'reveil:locale',
    seenBadges: 'reveil:seen-badges',
    density: 'reveil:density',
    seenLevel: 'reveil:seen-level',
    theme: 'reveil:theme',
    tourCompleted: 'reveil:tour-completed',
    seenStreakMilestones: 'reveil:seen-streak-milestones',
    preferredTone: 'reveil:preferred-tone',
    adminToken: 'reveil:admin-token',
} as const;

export type PreferredTone = 'gentle' | 'firm' | 'playful' | 'coach';

export type Density = 'comfortable' | 'compact';
export type ThemePreference = 'light' | 'dark' | 'system';

export const prefs = {
    async hasOnboarded(): Promise<boolean> {
        return (await AsyncStorage.getItem(KEYS.onboarded)) === 'true';
    },
    async setOnboarded(value: boolean): Promise<void> {
        await AsyncStorage.setItem(KEYS.onboarded, value ? 'true' : 'false');
    },
    async getLocale(): Promise<string | null> {
        return AsyncStorage.getItem(KEYS.locale);
    },
    async setLocale(locale: string): Promise<void> {
        await AsyncStorage.setItem(KEYS.locale, locale);
    },
    async getSeenBadges(): Promise<string[]> {
        const raw = await AsyncStorage.getItem(KEYS.seenBadges);
        if (!raw) return [];
        try {
            const parsed = JSON.parse(raw);
            return Array.isArray(parsed) ? parsed.filter((v) => typeof v === 'string') : [];
        } catch {
            return [];
        }
    },
    async setSeenBadges(ids: string[]): Promise<void> {
        await AsyncStorage.setItem(KEYS.seenBadges, JSON.stringify(ids));
    },
    async getDensity(): Promise<Density> {
        const raw = await AsyncStorage.getItem(KEYS.density);
        return raw === 'compact' ? 'compact' : 'comfortable';
    },
    async setDensity(density: Density): Promise<void> {
        await AsyncStorage.setItem(KEYS.density, density);
    },
    async getSeenLevel(): Promise<number> {
        const raw = await AsyncStorage.getItem(KEYS.seenLevel);
        const n = raw ? Number(raw) : 1;
        return Number.isFinite(n) && n >= 1 ? n : 1;
    },
    async setSeenLevel(level: number): Promise<void> {
        await AsyncStorage.setItem(KEYS.seenLevel, String(Math.max(1, Math.floor(level))));
    },
    async getTheme(): Promise<ThemePreference> {
        const raw = await AsyncStorage.getItem(KEYS.theme);
        return raw === 'light' || raw === 'dark' ? raw : 'system';
    },
    async setTheme(pref: ThemePreference): Promise<void> {
        await AsyncStorage.setItem(KEYS.theme, pref);
    },
    async hasCompletedTour(): Promise<boolean> {
        return (await AsyncStorage.getItem(KEYS.tourCompleted)) === 'true';
    },
    async setTourCompleted(value: boolean): Promise<void> {
        await AsyncStorage.setItem(KEYS.tourCompleted, value ? 'true' : 'false');
    },
    async getSeenStreakMilestones(): Promise<Record<string, number[]>> {
        const raw = await AsyncStorage.getItem(KEYS.seenStreakMilestones);
        if (!raw) return {};
        try {
            const parsed = JSON.parse(raw);
            return typeof parsed === 'object' && parsed !== null ? parsed : {};
        } catch {
            return {};
        }
    },
    async setSeenStreakMilestones(map: Record<string, number[]>): Promise<void> {
        await AsyncStorage.setItem(KEYS.seenStreakMilestones, JSON.stringify(map));
    },
    async getPreferredTone(): Promise<PreferredTone | null> {
        const raw = await AsyncStorage.getItem(KEYS.preferredTone);
        if (raw === 'gentle' || raw === 'firm' || raw === 'playful' || raw === 'coach') return raw;
        return null;
    },
    async setPreferredTone(tone: PreferredTone): Promise<void> {
        await AsyncStorage.setItem(KEYS.preferredTone, tone);
    },
    async getAdminToken(): Promise<string | null> {
        return AsyncStorage.getItem(KEYS.adminToken);
    },
    async setAdminToken(token: string): Promise<void> {
        if (!token) await AsyncStorage.removeItem(KEYS.adminToken);
        else await AsyncStorage.setItem(KEYS.adminToken, token);
    },
};

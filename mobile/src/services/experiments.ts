import AsyncStorage from '@react-native-async-storage/async-storage';
import { getLocale } from './i18n';

/** A behavioural experiment. Lives only on this device; never sent to the server or any AI. */
export interface Experiment {
    id: string;
    belief: string;
    beliefBefore: number; // 0–100, step 10
    prediction: string;
    plan: string;
    createdAt: string; // ISO 8601
    outcome?: string; // set together with beliefAfter and closedAt when closed
    learned?: string;
    beliefAfter?: number;
    closedAt?: string;
}

/** Turkish writes the percent sign first: %80. */
export const pct = (n: number) => (getLocale() === 'tr' ? `%${n}` : `${n}%`);

const listKey = (uid: string) => `reveil:experiments:${uid}`;
const adultKey = (uid: string) => `reveil:experiments-adult:${uid}`;

export const experiments = {
    async list(uid: string): Promise<Experiment[]> {
        const raw = await AsyncStorage.getItem(listKey(uid));
        return raw ? JSON.parse(raw) : [];
    },
    async save(uid: string, experiment: Experiment): Promise<void> {
        const others = (await experiments.list(uid)).filter((e) => e.id !== experiment.id);
        await AsyncStorage.setItem(listKey(uid), JSON.stringify([...others, experiment]));
    },
    async remove(uid: string, id: string): Promise<void> {
        const rest = (await experiments.list(uid)).filter((e) => e.id !== id);
        await AsyncStorage.setItem(listKey(uid), JSON.stringify(rest));
    },
    /** Delete account: drop everything this flow stored for the uid. */
    async clear(uid: string): Promise<void> {
        await AsyncStorage.multiRemove([listKey(uid), adultKey(uid)]);
    },
    async isAdult(uid: string): Promise<boolean> {
        return (await AsyncStorage.getItem(adultKey(uid))) === 'true';
    },
    async setAdult(uid: string): Promise<void> {
        await AsyncStorage.setItem(adultKey(uid), 'true');
    },
    /** JSON export: server data plus experiments. Experiments still export when the server is unreachable. */
    async withExport(uid: string, serverExport: () => Promise<unknown>): Promise<{ data: object; serverIncluded: boolean }> {
        const list = await experiments.list(uid);
        try {
            return { data: { ...(await serverExport() as object), experiments: list }, serverIncluded: true };
        } catch {
            return { data: { experiments: list }, serverIncluded: false };
        }
    },
};

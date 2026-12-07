import AsyncStorage from '@react-native-async-storage/async-storage';
import { experiments, Experiment } from './experiments';

const open: Experiment = {
    id: 'e1',
    belief: 'If I speak up, people will think I am stupid',
    beliefBefore: 80,
    prediction: 'Someone laughs',
    plan: 'Thursday stand-up, one question',
    createdAt: '2026-12-01T10:00:00.000Z',
};

beforeEach(() => AsyncStorage.clear());

describe('experiments storage', () => {
    it('lists an experiment after it is saved', async () => {
        await experiments.save('ada@x.com', open);

        expect(await experiments.list('ada@x.com')).toEqual([open]);
    });

    it('treats a corrupt stored value as an empty list instead of throwing', async () => {
        await AsyncStorage.setItem('reveil:experiments:ada@x.com', '{not json');

        expect(await experiments.list('ada@x.com')).toEqual([]);
    });

    it('updates an experiment saved again with the same id', async () => {
        await experiments.save('ada@x.com', open);
        const closed = { ...open, outcome: 'Nobody laughed', beliefAfter: 50, closedAt: '2026-12-04T09:00:00.000Z' };

        await experiments.save('ada@x.com', closed);

        expect(await experiments.list('ada@x.com')).toEqual([closed]);
    });

    it('deletes one experiment and keeps the rest', async () => {
        const other = { ...open, id: 'e2', belief: 'Another belief' };
        await experiments.save('ada@x.com', open);
        await experiments.save('ada@x.com', other);

        await experiments.remove('ada@x.com', 'e1');

        expect(await experiments.list('ada@x.com')).toEqual([other]);
    });

    it('remembers the 18+ declaration per account', async () => {
        expect(await experiments.isAdult('ada@x.com')).toBe(false);

        await experiments.setAdult('ada@x.com');

        expect(await experiments.isAdult('ada@x.com')).toBe(true);
        expect(await experiments.isAdult('bob@x.com')).toBe(false);
    });

    it('clears one account (experiments and 18+ flag) and leaves another untouched', async () => {
        const bobs = { ...open, id: 'b1' };
        await experiments.save('ada@x.com', open);
        await experiments.setAdult('ada@x.com');
        await experiments.save('bob@x.com', bobs);

        await experiments.clear('ada@x.com');

        expect(await experiments.list('ada@x.com')).toEqual([]);
        expect(await experiments.isAdult('ada@x.com')).toBe(false);
        expect(await experiments.list('bob@x.com')).toEqual([bobs]);
    });

    it('adds the experiments to the server export', async () => {
        await experiments.save('ada@x.com', open);

        const result = await experiments.withExport('ada@x.com', async () => ({ habits: ['h1'] }));

        expect(result).toEqual({ data: { habits: ['h1'], experiments: [open] }, serverIncluded: true });
    });

    it('still exports the experiments when the server cannot be reached', async () => {
        await experiments.save('ada@x.com', open);

        const result = await experiments.withExport('ada@x.com', async () => {
            throw new Error('Network Error');
        });

        expect(result).toEqual({ data: { experiments: [open] }, serverIncluded: false });
    });
});

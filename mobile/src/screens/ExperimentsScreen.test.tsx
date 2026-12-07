import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { experiments } from '../services/experiments';
import { SafeAreaProvider } from 'react-native-safe-area-context';

jest.mock('../services/auth', () => ({ useAuth: () => ({ user: { uid: 'ada@x.com' } }) }));
jest.mock('@react-navigation/native', () => ({
    useFocusEffect: (cb: () => void) => {
        const React = require('react');
        React.useEffect(cb, []);
    },
}));

import ExperimentsScreen from './ExperimentsScreen';

const metrics = { frame: { x: 0, y: 0, width: 320, height: 640 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };

function renderScreen(navigation = { navigate: jest.fn() }) {
    render(
        <SafeAreaProvider initialMetrics={metrics}>
            <ExperimentsScreen navigation={navigation} />
        </SafeAreaProvider>,
    );
    return navigation;
}

beforeEach(() => AsyncStorage.clear());

describe('ExperimentsScreen', () => {
    it('opens on the intro: not therapy, the free MHRS route, and the 18+ question', async () => {
        renderScreen();

        expect(await screen.findByText(/not therapy/i)).toBeTruthy();
        expect(screen.getByText(/MHRS/)).toBeTruthy();
        expect(screen.getByRole('button', { name: /18 or older/i })).toBeTruthy();
        expect(screen.getByRole('button', { name: /under 18/i })).toBeTruthy();
    });

    it('remembers "18 or older" and moves on to the empty list', async () => {
        renderScreen();

        fireEvent.press(await screen.findByRole('button', { name: /18 or older/i }));

        expect(await screen.findByText(/no experiments yet/i)).toBeTruthy();
        expect(await experiments.isAdult('ada@x.com')).toBe(true);
    });

    it('blocks under-18s without storing the answer, and points to support', async () => {
        const navigation = renderScreen();

        fireEvent.press(await screen.findByRole('button', { name: /under 18/i }));

        expect(await screen.findByText(/school counsellor/i)).toBeTruthy();
        expect(await experiments.isAdult('ada@x.com')).toBe(false);
        fireEvent.press(screen.getByRole('button', { name: /support lines/i }));
        expect(navigation.navigate).toHaveBeenCalledWith('Crisis');
    });

    it('lists open experiments (newest first) above done ones, and opens the one tapped', async () => {
        const base = { prediction: 'p', plan: 'p', beliefBefore: 80 };
        await experiments.setAdult('ada@x.com');
        await experiments.save('ada@x.com', { ...base, id: 'old', belief: 'Belief open old', createdAt: '2026-12-01T00:00:00Z' });
        await experiments.save('ada@x.com', {
            ...base, id: 'done', belief: 'Belief done', createdAt: '2026-12-02T00:00:00Z',
            outcome: 'Nobody laughed', beliefAfter: 55, closedAt: '2026-12-03T00:00:00Z',
        });
        await experiments.save('ada@x.com', { ...base, id: 'new', belief: 'Belief open new', createdAt: '2026-12-04T00:00:00Z' });
        const navigation = renderScreen();

        await screen.findByText('Belief done');
        expect(screen.getAllByText(/^Belief/).map((n) => n.props.children)).toEqual([
            'Belief open new', 'Belief open old', 'Belief done',
        ]);
        expect(screen.getByText('80% → 55%')).toBeTruthy();
        fireEvent.press(screen.getByText('Belief done'));
        expect(navigation.navigate).toHaveBeenCalledWith('ExperimentEdit', { id: 'done' });
    });
});

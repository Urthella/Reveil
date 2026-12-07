import React from 'react';
import { Alert } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Experiment, experiments } from '../services/experiments';

jest.mock('../services/auth', () => ({ useAuth: () => ({ user: { uid: 'ada@x.com' } }) }));
jest.mock('../services/toast', () => ({ showToast: jest.fn() }));
import { showToast } from '../services/toast';

import ExperimentEditScreen from './ExperimentEditScreen';

const metrics = { frame: { x: 0, y: 0, width: 320, height: 640 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
const UID = 'ada@x.com';
const openExperiment: Experiment = {
    id: 'e1',
    belief: 'If I speak up, people will think I am stupid',
    beliefBefore: 80,
    prediction: 'Someone laughs',
    plan: 'Thursday stand-up, one question',
    createdAt: '2026-12-01T10:00:00.000Z',
};
const doneExperiment: Experiment = {
    ...openExperiment,
    outcome: 'Nobody laughed',
    beliefAfter: 50,
    closedAt: '2026-12-04T09:00:00.000Z',
};

function renderScreen(params: Record<string, string> = {}) {
    const navigation = { goBack: jest.fn(), navigate: jest.fn(), replace: jest.fn() };
    render(
        <SafeAreaProvider initialMetrics={metrics}>
            <ExperimentEditScreen navigation={navigation} route={{ params }} />
        </SafeAreaProvider>,
    );
    return navigation;
}

function fillBefore(belief = 'If I speak up, people will think I am stupid') {
    fireEvent.changeText(screen.getByLabelText('Belief'), belief);
    fireEvent.press(screen.getByLabelText('How much I believe it 80%'));
    fireEvent.changeText(screen.getByLabelText('Prediction: what will visibly happen'), 'Someone laughs');
    fireEvent.changeText(screen.getByLabelText('Plan: what, when, where'), 'Thursday stand-up, one question');
}

beforeEach(() => AsyncStorage.clear());

describe('ExperimentEditScreen', () => {
    it('starts a new experiment only once belief, %, prediction and plan are filled', async () => {
        const navigation = renderScreen();
        const start = await screen.findByRole('button', { name: /start experiment/i });

        fireEvent.changeText(screen.getByLabelText('Belief'), 'If I speak up, people will think I am stupid');
        fireEvent.press(start);
        expect(await experiments.list(UID)).toEqual([]);

        fillBefore();
        fireEvent.press(start);

        await waitFor(() => expect(navigation.goBack).toHaveBeenCalled());
        const [saved] = await experiments.list(UID);
        expect(saved).toMatchObject({
            belief: 'If I speak up, people will think I am stupid',
            beliefBefore: 80,
            prediction: 'Someone laughs',
            plan: 'Thursday stand-up, one question',
        });
        expect(saved.closedAt).toBeUndefined();
    });

    it('ignores a double tap on start', async () => {
        const navigation = renderScreen();
        const start = await screen.findByRole('button', { name: /start experiment/i });
        fillBefore();

        fireEvent.press(start);
        fireEvent.press(start);

        await waitFor(() => expect(navigation.goBack).toHaveBeenCalled());
        expect(navigation.goBack).toHaveBeenCalledTimes(1);
        expect(await experiments.list(UID)).toHaveLength(1);
    });

    it('keeps the buttons working after a failed save, and says so', async () => {
        // setItem is already a jest mock (jest.setup.js): a one-off rejection, no spy to restore.
        (AsyncStorage.setItem as jest.Mock).mockRejectedValueOnce(new Error('disk full'));
        const navigation = renderScreen();
        const start = await screen.findByRole('button', { name: /start experiment/i });
        fillBefore();

        fireEvent.press(start);
        await waitFor(() => expect(showToast).toHaveBeenCalledWith(expect.stringMatching(/could not save/i), 'warning'));
        expect(navigation.goBack).not.toHaveBeenCalled();

        fireEvent.press(start);
        await waitFor(() => expect(navigation.goBack).toHaveBeenCalled());
        expect(await experiments.list(UID)).toHaveLength(1);
    });

    it('goes back when the experiment no longer exists', async () => {
        const navigation = renderScreen({ id: 'gone' });

        await waitFor(() => expect(navigation.goBack).toHaveBeenCalled());
    });

    it('cannot finish until what happened and the new % are filled', async () => {
        await experiments.save(UID, openExperiment);
        const navigation = renderScreen({ id: 'e1' });
        const finish = await screen.findByRole('button', { name: /finish experiment/i });

        fireEvent.press(finish);
        fireEvent.changeText(screen.getByLabelText('What actually happened'), 'Nobody laughed');
        fireEvent.press(finish);

        expect(navigation.goBack).not.toHaveBeenCalled();
        expect((await experiments.list(UID))[0].closedAt).toBeUndefined();
    });

    it('finishes an open experiment with what happened and the new %', async () => {
        await experiments.save(UID, openExperiment);
        const navigation = renderScreen({ id: 'e1' });

        fireEvent.changeText(await screen.findByLabelText('What actually happened'), 'Nobody laughed');
        fireEvent.press(screen.getByLabelText('How much I believe it now 50%'));
        fireEvent.press(screen.getByRole('button', { name: /finish experiment/i }));

        await waitFor(() => expect(navigation.goBack).toHaveBeenCalled());
        const [saved] = await experiments.list(UID);
        expect(saved).toMatchObject({ ...openExperiment, outcome: 'Nobody laughed', beliefAfter: 50 });
        expect(typeof saved.closedAt).toBe('string');
    });

    it('shows a done experiment read-only and offers to test the belief again', async () => {
        await experiments.save(UID, doneExperiment);
        const navigation = renderScreen({ id: 'e1' });

        expect(await screen.findByText('Nobody laughed')).toBeTruthy();
        expect(screen.queryByLabelText('Belief')).toBeNull();
        fireEvent.press(screen.getByRole('button', { name: /test again/i }));

        expect(navigation.replace).toHaveBeenCalledWith('ExperimentEdit', { retestOf: 'e1' });
    });

    it('starts a re-test with the belief copied and the last % as the starting point', async () => {
        await experiments.save(UID, doneExperiment);
        renderScreen({ retestOf: 'e1' });

        await waitFor(() => expect(screen.getByLabelText('Belief').props.value).toBe(doneExperiment.belief));
        expect(screen.getByLabelText('How much I believe it 50%').props.accessibilityState.selected).toBe(true);
        expect(screen.getByLabelText('Prediction: what will visibly happen').props.value).toBe('');
        expect(screen.getByRole('button', { name: /start experiment/i })).toBeTruthy();
    });

    it('still saves a crisis-sounding belief, then offers the support lines instead of going back', async () => {
        const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
        const navigation = renderScreen();
        await screen.findByRole('button', { name: /start experiment/i });

        fillBefore('Ölsem kimse fark etmez, bazen ölmek istiyorum');
        fireEvent.press(screen.getByRole('button', { name: /start experiment/i }));

        await waitFor(() => expect(alert).toHaveBeenCalled());
        expect(await experiments.list(UID)).toHaveLength(1);
        expect(navigation.goBack).not.toHaveBeenCalled();
        const buttons = alert.mock.calls[0][2]!;
        buttons.find((b) => /support lines/i.test(b.text!))!.onPress!();
        expect(navigation.replace).toHaveBeenCalledWith('Crisis');
        alert.mockRestore();
    });

    it('saves edits to an open experiment without finishing it', async () => {
        await experiments.save(UID, openExperiment);
        const navigation = renderScreen({ id: 'e1' });

        fireEvent.changeText(await screen.findByLabelText('Plan: what, when, where'), 'Friday retro instead');
        fireEvent.press(screen.getByRole('button', { name: /save changes/i }));

        await waitFor(() => expect(navigation.goBack).toHaveBeenCalled());
        expect(await experiments.list(UID)).toEqual([{ ...openExperiment, plan: 'Friday retro instead' }]);
    });

    it.each([
        ['an open', openExperiment],
        ['a done', doneExperiment],
    ])('deletes %s experiment after confirmation', async (_, experiment) => {
        const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
        await experiments.save(UID, experiment);
        const navigation = renderScreen({ id: 'e1' });

        fireEvent.press(await screen.findByRole('button', { name: /^delete$/i }));
        expect(await experiments.list(UID)).toHaveLength(1);
        const confirm = alert.mock.calls[0][2]!.find((b) => b.style === 'destructive')!;
        await confirm.onPress!();

        expect(await experiments.list(UID)).toEqual([]);
        expect(navigation.goBack).toHaveBeenCalled();
        alert.mockRestore();
    });
});

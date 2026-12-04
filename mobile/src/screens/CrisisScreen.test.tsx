import React from 'react';
import { Linking } from 'react-native';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import CrisisScreen from './CrisisScreen';

const metrics = { frame: { x: 0, y: 0, width: 320, height: 640 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };

describe('CrisisScreen', () => {
    it('shows every support line, 112 included, and dials the one tapped', async () => {
        jest.spyOn(Linking, 'canOpenURL').mockResolvedValue(true);
        const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);

        render(
            <SafeAreaProvider initialMetrics={metrics}>
                <CrisisScreen navigation={{ navigate: jest.fn() }} />
            </SafeAreaProvider>,
        );

        for (const number of [/115/, /184/, /112/, /988/, /116 123/]) {
            expect(screen.getByText(number)).toBeTruthy();
        }
        fireEvent.press(screen.getByText(/112/));
        await waitFor(() => expect(openURL).toHaveBeenCalledWith('tel:112'));
    });

    it('opens the breathing exercise', () => {
        const navigate = jest.fn();
        render(
            <SafeAreaProvider initialMetrics={metrics}>
                <CrisisScreen navigation={{ navigate }} />
            </SafeAreaProvider>,
        );

        fireEvent.press(screen.getByRole('button', { name: /breath/i }));

        expect(navigate).toHaveBeenCalledWith('Breathing');
    });
});

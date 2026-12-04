import { of } from 'rxjs';
import { FeedbackService } from './feedback.service';

function makeService() {
    const http = { post: jest.fn(() => of({ data: { suggestions: [], source: 'rule' } })) };
    const service = new FeedbackService({} as any, {} as any, {} as any, http as any);
    return { service, http };
}

describe('FeedbackService.suggestHabits', () => {
    it.each([
        'ölmek istiyorum',
        'bazen ölmek isterim',
        'OLMEK ISTIYORUM', // typed on an English keyboard, caps lock on
        "I don't want to live anymore",
        'İntihar etmeyi düşünüyorum',
        'I want to kill myself',
    ])('keeps "%s" away from the AI engine and flags a crisis', async (goal) => {
        const { service, http } = makeService();

        const res = await service.suggestHabits(goal, 'tr');

        expect(res).toEqual({ suggestions: [], source: 'rule', crisis: true });
        expect(http.post).not.toHaveBeenCalled();
    });

    it('still sends an ordinary goal to the AI engine', async () => {
        const { service, http } = makeService();

        const res = await service.suggestHabits('daha iyi uyumak istiyorum', 'tr');

        expect(http.post).toHaveBeenCalledTimes(1);
        expect(res.crisis).toBeFalsy();
    });
});

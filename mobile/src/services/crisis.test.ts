import { isCrisisText } from './crisis';

describe('isCrisisText', () => {
    it.each([
        'ölmek istiyorum',
        'bazen ölmek isterim',
        'OLMEK ISTIYORUM',
        "I don't want to live anymore",
        'İntihar etmeyi düşünüyorum',
        'I want to kill myself',
    ])('flags "%s"', (text) => {
        expect(isCrisisText(text)).toBe(true);
    });

    it('lets an ordinary belief through', () => {
        expect(isCrisisText('Toplantıda konuşursam aptal görünürüm')).toBe(false);
    });
});

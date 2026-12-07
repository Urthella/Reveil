// Copy of the backend stems (backend/src/feedback/feedback.service.ts, CRISIS_TERMS): keep the two lists in sync.
// Experiments never leave the phone, so the check has to run here.
// shortcut: substring keywords miss paraphrases and other languages; move to a classifier if free text grows.
const CRISIS_TERMS = [
    'intihar', 'kendimi oldur', 'olmek ist', 'yasamak istemi', 'hayatima son', 'kendime zarar', 'canima kiy',
    'suicid', 'kill myself', 'end my life', 'want to die', "don't want to live", 'dont want to live',
    'self-harm', 'self harm', 'hurt myself',
];

const TR_FOLD: Record<string, string> = { ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u' };

/** Fold Turkish letters with a plain map (not NFD + \p{M}) so it does not depend on Hermes' Unicode support. */
export function isCrisisText(text: string): boolean {
    const folded = text.replace(/İ/g, 'i').toLowerCase().replace(/[çğıöşü]/g, (c) => TR_FOLD[c]);
    return CRISIS_TERMS.some((term) => folded.includes(term));
}

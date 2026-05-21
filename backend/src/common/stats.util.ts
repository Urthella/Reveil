import { HabitLog } from '../tracking/habit-log.entity';

export interface HabitStats {
    consistencyScore: number; // 0..100
    completedDays: number;
    totalDays: number;
    currentStreak: number;
    windowDays: number;
}

const ONE_DAY_MS = 24 * 60 * 60 * 1000;

export function isoDate(d: Date): string {
    return d.toISOString().slice(0, 10);
}

export function daysAgoIso(days: number, ref: Date = new Date()): string {
    const d = new Date(ref.getTime() - days * ONE_DAY_MS);
    return isoDate(d);
}

/**
 * Returns the longest consecutive-completion streak ever achieved across the
 * provided logs (treating frozen days as bridge days that don't break the
 * run). Walks all distinct completed dates rather than capping at a window,
 * so the comeback narrative can reference the user's lifetime peak.
 */
export function peakStreakFromLogs(logs: HabitLog[]): number {
    if (!logs?.length) return 0;
    const completed = new Set(logs.filter((l) => l.completed && !l.frozen).map((l) => l.date));
    const frozen = new Set(logs.filter((l) => l.frozen).map((l) => l.date));
    const dates = Array.from(new Set([...completed, ...frozen])).sort();
    let peak = 0;
    let run = 0;
    let prev: string | null = null;
    for (const d of dates) {
        if (!prev) {
            if (completed.has(d)) run = 1;
            else run = 0;
            prev = d;
            peak = Math.max(peak, run);
            continue;
        }
        const prevMs = new Date(prev).getTime();
        const dMs = new Date(d).getTime();
        const gap = Math.round((dMs - prevMs) / ONE_DAY_MS);
        if (gap === 1) {
            run = completed.has(d) ? run + (completed.has(prev) || frozen.has(prev) ? 1 : 1) : (frozen.has(d) ? run : 0);
        } else {
            run = completed.has(d) ? 1 : 0;
        }
        peak = Math.max(peak, run);
        prev = d;
    }
    return peak;
}

/**
 * Returns the rolling 7-day average mood score (0..10) across the supplied
 * logs. Excludes frozen days and entries without a numeric mood. Returns
 * null when no mood-tagged entry exists in the window — callers can choose
 * to omit the field rather than send a misleading 0.
 */
export function avgMood7dFromLogs(logs: HabitLog[], ref: Date = new Date()): number | null {
    if (!logs?.length) return null;
    const cutoff = daysAgoIso(7, ref);
    const moods = logs
        .filter((l) => !l.frozen && l.date >= cutoff && typeof l.moodScore === 'number')
        .map((l) => l.moodScore as number);
    if (!moods.length) return null;
    const avg = moods.reduce((s, v) => s + v, 0) / moods.length;
    return Math.round(avg * 10) / 10;
}

export function computeStats(logs: HabitLog[], windowDays = 30, expectedDaysPerWeek = 7): HabitStats {
    const today = new Date();
    const completedDates = new Set(
        logs.filter((l) => l.completed && !l.frozen).map((l) => l.date),
    );
    const frozenDates = new Set(
        logs.filter((l) => l.frozen).map((l) => l.date),
    );

    let completedDays = 0;
    for (let i = 0; i < windowDays; i++) {
        if (completedDates.has(daysAgoIso(i, today))) completedDays++;
    }

    let currentStreak = 0;
    for (let i = 0; i < 365; i++) {
        const date = daysAgoIso(i, today);
        if (completedDates.has(date)) {
            currentStreak++;
        } else if (frozenDates.has(date)) {
            // Freeze day — walk past without incrementing the streak.
            continue;
        } else if (i === 0) {
            // Today not yet logged — keep walking back.
            continue;
        } else {
            break;
        }
    }

    // Expected completions across the window — e.g. a 3×/week target over a 30-day
    // window expects ~12.86 completions, so completing 13 days clamps to 100%.
    const safeTarget = Math.max(1, Math.min(7, expectedDaysPerWeek || 7));
    const expected = Math.max(1, (windowDays * safeTarget) / 7);
    const ratio = Math.min(1, completedDays / expected);
    const consistencyScore = Math.round(ratio * 100);
    return {
        consistencyScore,
        completedDays,
        totalDays: windowDays,
        currentStreak,
        windowDays,
    };
}

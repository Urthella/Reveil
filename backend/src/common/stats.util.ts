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

// MARK: - Richer context for AI feedback prompts.

export interface MoodInsights {
    /** Last 7 days of mood scores averaged (1–10), null if no data. */
    average7d: number | null;
    /** Days 8–14 averaged — used to derive a 'rising'/'falling' trend. */
    average14dPrior: number | null;
    trend: 'rising' | 'falling' | 'steady' | 'no-data';
    /** How many non-null mood entries fed `average7d`. */
    sampleSize: number;
}

export function computeMoodInsights(logs: HabitLog[]): MoodInsights {
    const cutoff7 = daysAgoIso(6);
    const cutoff14 = daysAgoIso(13);

    const recent: number[] = [];
    const prior: number[] = [];
    for (const log of logs) {
        if (log.moodScore == null) continue;
        if (log.date >= cutoff7) {
            recent.push(log.moodScore);
        } else if (log.date >= cutoff14) {
            prior.push(log.moodScore);
        }
    }

    const avg = (xs: number[]) =>
        xs.length === 0 ? null : Math.round((xs.reduce((s, x) => s + x, 0) / xs.length) * 10) / 10;

    const average7d = avg(recent);
    const average14dPrior = avg(prior);

    let trend: MoodInsights['trend'] = 'no-data';
    if (average7d != null && average14dPrior != null) {
        const delta = average7d - average14dPrior;
        if (delta >= 0.5) trend = 'rising';
        else if (delta <= -0.5) trend = 'falling';
        else trend = 'steady';
    } else if (average7d != null) {
        trend = 'steady';
    }

    return {
        average7d,
        average14dPrior,
        trend,
        sampleSize: recent.length,
    };
}

export interface DayOfWeekStrength {
    /** Index 0=Sun … 6=Sat. Value is completion-rate percentage over the window. */
    completionByDay: number[];
    /** Lowest-rate day if any day is meaningfully weak (<50 %), else null. */
    weakestDayIndex: number | null;
    /** Highest-rate day if a meaningful peak (>=70 %), else null. */
    strongestDayIndex: number | null;
}

export function computeDayOfWeekStrength(logs: HabitLog[], windowDays = 30): DayOfWeekStrength {
    const counts = new Array(7).fill(0);
    const opportunities = new Array(7).fill(0);
    const completedDates = new Set(
        logs.filter((l) => l.completed && !l.frozen).map((l) => l.date),
    );

    for (let i = 0; i < windowDays; i++) {
        const iso = daysAgoIso(i);
        const dayOfWeek = new Date(iso + 'T00:00:00Z').getUTCDay();
        opportunities[dayOfWeek]++;
        if (completedDates.has(iso)) counts[dayOfWeek]++;
    }

    const completionByDay = counts.map((c, i) =>
        opportunities[i] === 0 ? 0 : Math.round((c / opportunities[i]) * 100),
    );

    // Only flag a weak/strong day if we have at least 2 opportunities for it,
    // otherwise a single missed Tuesday in the window inflates the signal.
    let weakestDayIndex: number | null = null;
    let strongestDayIndex: number | null = null;
    let minRate = 101;
    let maxRate = -1;
    for (let i = 0; i < 7; i++) {
        if (opportunities[i] < 2) continue;
        if (completionByDay[i] < minRate) {
            minRate = completionByDay[i];
            weakestDayIndex = i;
        }
        if (completionByDay[i] > maxRate) {
            maxRate = completionByDay[i];
            strongestDayIndex = i;
        }
    }
    if (minRate >= 50) weakestDayIndex = null;
    if (maxRate < 70) strongestDayIndex = null;

    return { completionByDay, weakestDayIndex, strongestDayIndex };
}

export interface RecentSignals {
    /** Last 3 non-empty, non-trigger notes — for the AI to quote/respond to. */
    notes: string[];
    /** Lowercase trigger rawValues (stress/boredom/social/…) extracted from
     *  recovery logs that carry a `[trigger] …` prefix. Most-recent first. */
    triggers: string[];
}

const TRIGGER_PREFIX = /^\[([a-zA-Z]+)\]\s*/;

export function computeRecentSignals(logs: HabitLog[], maxNotes = 3, maxTriggers = 5): RecentSignals {
    const sorted = [...logs].sort((a, b) => b.date.localeCompare(a.date));
    const notes: string[] = [];
    const triggers: string[] = [];

    for (const log of sorted) {
        const raw = (log.notes ?? '').trim();
        if (!raw) continue;
        const match = raw.match(TRIGGER_PREFIX);
        if (match) {
            const trig = match[1].toLowerCase();
            if (triggers.length < maxTriggers && !triggers.includes(trig)) {
                triggers.push(trig);
            }
            // Keep the prose part (after the prefix) as a note if present.
            const rest = raw.replace(TRIGGER_PREFIX, '').trim();
            if (rest && notes.length < maxNotes) notes.push(rest);
        } else if (notes.length < maxNotes) {
            notes.push(raw);
        }
        if (notes.length >= maxNotes && triggers.length >= maxTriggers) break;
    }

    return { notes, triggers };
}

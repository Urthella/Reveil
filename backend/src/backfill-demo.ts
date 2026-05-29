/* One-shot demo prep script. Run with:
 *   cd backend && npx ts-node -r tsconfig-paths/register src/backfill-demo.ts
 *
 * For every habit owned by `demo-user`, it:
 *   • backfills the last 60 days of logs with a realistic completion-rate
 *     curve (recovery habits ~85 %, others ~70 %, with mid-week dips and
 *     a small "rising trend" toward today),
 *   • sprinkles mood scores 4–9 and a handful of bilingual notes / trigger
 *     prefixes so the AI Coach prompt has signals to quote,
 *   • DELETES today's logs so the jury sees a clean "tap to mark done" UI.
 *
 * It is idempotent: existing logs for a (habit, date) are replaced.
 */
import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AppModule } from './app.module';
import { Habit } from './habits/habit.entity';
import { HabitLog } from './tracking/habit-log.entity';

const DEMO_USER_ID = 'demo-user';
const BACKFILL_DAYS = 60;

const SAMPLE_NOTES_EN = [
    'Felt focused after the morning routine.',
    'Tired but pushed through the second half.',
    'Easy day — momentum is real.',
    'Skipped a moment, came back to it.',
    'Mood lifted right after.',
];
const SAMPLE_NOTES_TR = [
    'Sabah rutininden sonra odaklı hissettim.',
    'Yorgundum ama yarısından sonra toparladım.',
    'Rahat bir gündü — ivme tutuyor.',
    'Bir an bıraktım, geri döndüm.',
    'Hemen ardından mood yükseldi.',
];
const RECOVERY_TRIGGERS = ['stress', 'boredom', 'social', 'craving', 'fatigue'];

function isoDaysAgo(n: number): string {
    return new Date(Date.now() - n * 86400000).toISOString().slice(0, 10);
}

function pick<T>(xs: T[]): T {
    return xs[Math.floor(Math.random() * xs.length)];
}

async function run() {
    const app = await NestFactory.createApplicationContext(AppModule, {
        logger: ['error', 'warn', 'log'],
    });
    const log = new Logger('Backfill');

    const habitRepo = app.get<Repository<Habit>>(getRepositoryToken(Habit));
    const logRepo = app.get<Repository<HabitLog>>(getRepositoryToken(HabitLog));

    const habits = await habitRepo.find({ where: { userId: DEMO_USER_ID, active: true } });
    if (habits.length === 0) {
        log.warn('No active habits for demo-user — nothing to backfill.');
        await app.close();
        return;
    }

    const today = isoDaysAgo(0);

    log.log(`Wiping existing logs for ${habits.length} habits then re-seeding ${BACKFILL_DAYS} days…`);
    for (const habit of habits) {
        // Clear out anything that's there so the demo distribution is clean.
        await logRepo.delete({ habitId: habit.id });

        const isRecovery = (habit.category ?? 'general') === 'recovery';
        const baseRate = isRecovery ? 0.85 : 0.7;
        const newRows: Partial<HabitLog>[] = [];

        // Skip i=0 (today) — jury marks those live.
        for (let i = 1; i <= BACKFILL_DAYS; i++) {
            const date = isoDaysAgo(i);
            const dayOfWeek = new Date(date + 'T00:00:00Z').getUTCDay();

            // Slight Wednesday/Thursday dip (mid-week is realistic).
            const midWeekDip = dayOfWeek === 3 || dayOfWeek === 4 ? -0.1 : 0;
            // Rising trend — recent days complete a touch more often.
            const recencyBoost = (BACKFILL_DAYS - i) / (BACKFILL_DAYS * 4); // 0..0.25
            const probability = Math.min(0.97, Math.max(0.2, baseRate + midWeekDip + recencyBoost));

            const completed = Math.random() < probability;
            const moodScore = completed ? 6 + Math.floor(Math.random() * 4) // 6..9
                                        : 4 + Math.floor(Math.random() * 3); // 4..6

            // ~1 in 7 logs gets a note so the AI has something to quote.
            let notes: string | undefined;
            if (Math.random() < 0.15) {
                if (isRecovery && !completed) {
                    notes = `[${pick(RECOVERY_TRIGGERS)}] ${pick(SAMPLE_NOTES_EN)}`;
                } else {
                    notes = Math.random() < 0.5 ? pick(SAMPLE_NOTES_EN) : pick(SAMPLE_NOTES_TR);
                }
            }

            newRows.push({
                habitId: habit.id,
                userId: DEMO_USER_ID,
                date,
                completed,
                frozen: false,
                moodScore,
                notes,
            });
        }

        // Sprinkle one freeze day in the past 14 days so the streak-with-freeze
        // story works on the dashboard if the jury asks about it.
        const freezeIdx = Math.floor(Math.random() * 14) + 1;
        const freezeDate = isoDaysAgo(freezeIdx);
        const freezeRow = newRows.find((r) => r.date === freezeDate);
        if (freezeRow) {
            freezeRow.completed = false;
            freezeRow.frozen = true;
            freezeRow.notes = undefined;
        }

        await logRepo.save(newRows.map((r) => logRepo.create(r)));

        const completedCount = newRows.filter((r) => r.completed).length;
        log.log(`  · ${habit.title.padEnd(34)} → ${completedCount}/${BACKFILL_DAYS} completed, today: clean slate`);
    }

    // Belt-and-braces: also delete any log dated today (in case the user
    // tapped Mark Done before running the script).
    for (const habit of habits) {
        await logRepo.delete({ habitId: habit.id, date: today });
    }
    log.log(`Cleared today (${today}) so the jury can mark habits live.`);

    log.log('Done. Reload the app and switch to the Dashboard tab.');
    await app.close();
}

run().catch((err) => {
    // eslint-disable-next-line no-console
    console.error('Backfill failed:', err);
    process.exit(1);
});

import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AppModule } from './app.module';
import { User } from './users/user.entity';
import { Habit } from './habits/habit.entity';
import { HabitLog } from './tracking/habit-log.entity';
import { FeedbackLog } from './feedback/feedback.entity';
import { Reminder } from './notifications/reminder.entity';

const DEMO_USER_ID = 'demo-user';
const DEMO_EMAIL = 'demo@reveil.app';

interface SeedHabit {
    title: string;
    description: string;
    frequency: 'daily' | 'weekly';
    timeOfDay: 'morning' | 'afternoon' | 'evening' | 'anytime';
    category: 'health' | 'productivity' | 'mindfulness' | 'social' | 'recovery' | 'general';
    color?: string;
    completionRate: number; // 0..1 — share of last 30 days marked completed
    reminderTime?: string; // HH:mm — if set, a reminder row is also created
}

const HABITS: SeedHabit[] = [
    {
        title: 'Daily Reading',
        description: 'Read at least 10 pages of any book.',
        frequency: 'daily',
        timeOfDay: 'evening',
        category: 'mindfulness',
        color: '#8B5CF6', // violet
        completionRate: 0.8,
        reminderTime: '21:00',
    },
    {
        title: 'Morning Run',
        description: '20 minutes of light cardio after waking up.',
        frequency: 'daily',
        timeOfDay: 'morning',
        category: 'health',
        color: '#10B981', // emerald
        completionRate: 0.55,
        reminderTime: '07:00',
    },
    {
        title: 'No Social Media',
        description: 'Stay off social platforms for the full day.',
        frequency: 'daily',
        timeOfDay: 'anytime',
        category: 'recovery',
        color: '#F59E0B', // amber
        completionRate: 0.4,
        reminderTime: '09:00',
    },
    {
        title: 'Quit Smoking',
        description: 'One smoke-free day at a time. Wait 10 minutes before deciding on every urge.',
        frequency: 'daily',
        timeOfDay: 'anytime',
        category: 'recovery',
        color: '#EF4444', // red
        completionRate: 0.3,
        reminderTime: '08:30',
    },
];

function isoDaysAgo(n: number): string {
    return new Date(Date.now() - n * 86400000).toISOString().slice(0, 10);
}

async function run() {
    const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error', 'warn', 'log'] });
    const log = new Logger('Seed');

    const userRepo = app.get<Repository<User>>(getRepositoryToken(User));
    const habitRepo = app.get<Repository<Habit>>(getRepositoryToken(Habit));
    const logRepo = app.get<Repository<HabitLog>>(getRepositoryToken(HabitLog));
    const feedbackRepo = app.get<Repository<FeedbackLog>>(getRepositoryToken(FeedbackLog));
    const reminderRepo = app.get<Repository<Reminder>>(getRepositoryToken(Reminder));

    log.log('Resetting demo user…');
    const existingHabits = await habitRepo.find({ where: { userId: DEMO_USER_ID } });
    for (const h of existingHabits) {
        await logRepo.delete({ habitId: h.id });
        await reminderRepo.delete({ habitId: h.id });
    }
    await feedbackRepo.delete({ userId: DEMO_USER_ID });
    await habitRepo.delete({ userId: DEMO_USER_ID });
    await userRepo.delete({ id: DEMO_USER_ID });

    log.log('Creating demo user…');
    const user = await userRepo.save(
        userRepo.create({
            id: DEMO_USER_ID,
            email: DEMO_EMAIL,
            displayName: 'Reveil Demo',
        }),
    );

    log.log('Creating habits + 30 days of logs…');
    const createdHabits: { habit: Habit; seed: SeedHabit }[] = [];
    for (const seed of HABITS) {
        const habit = await habitRepo.save(
            habitRepo.create({
                title: seed.title,
                description: seed.description,
                frequency: seed.frequency,
                timeOfDay: seed.timeOfDay,
                category: seed.category,
                color: seed.color,
                userId: user.id,
            }),
        );
        createdHabits.push({ habit, seed });

        const logs: HabitLog[] = [];
        for (let i = 0; i < 30; i++) {
            // Bias toward more recent days completing more often.
            const recencyBoost = (30 - i) / 60; // 0..0.5
            const probability = Math.min(1, seed.completionRate + recencyBoost - 0.25);
            if (Math.random() < probability) {
                logs.push(
                    logRepo.create({
                        habitId: habit.id,
                        userId: user.id,
                        date: isoDaysAgo(i),
                        completed: true,
                        moodScore: 5 + Math.floor(Math.random() * 5),
                    }),
                );
            }
        }
        await logRepo.save(logs);
        log.log(`  · ${seed.title}: ${logs.length}/30 days`);
    }

    log.log('Creating reminders…');
    for (const { habit, seed } of createdHabits) {
        if (!seed.reminderTime) continue;
        await reminderRepo.save(
            reminderRepo.create({
                userId: user.id,
                habitId: habit.id,
                time: seed.reminderTime,
                weekdays: '1,2,3,4,5,6,7',
                enabled: true,
                message: `Time for ${seed.title.toLowerCase()} — keep your streak going.`,
            }),
        );
    }
    log.log(`  · ${createdHabits.filter((c) => c.seed.reminderTime).length} reminders created`);

    log.log('Creating sample AI feedback history…');
    const recoveryHabit = createdHabits.find((c) => c.habit.title === 'Quit Smoking')?.habit;
    const sampleFeedback = [
        {
            habit: createdHabits[0].habit,
            text: 'You\'re building real momentum — 24 of the last 30 days completed. The evening reading window is clearly working. Keep the chapter open by your bedside tonight.',
            source: 'openai',
            consistencyScore: 80,
            streak: 6,
            ageDays: 1,
        },
        {
            habit: createdHabits[1].habit,
            text: 'Mornings have been hit-or-miss this week, but you\'re still ahead of where you started. One light run tomorrow is enough to keep the rhythm — don\'t worry about distance.',
            source: 'openai',
            consistencyScore: 55,
            streak: 2,
            ageDays: 3,
        },
        {
            habit: createdHabits[2].habit,
            text: 'You stayed off social media four days in a row this week. That gap is where real focus rebuilds. Small wins, kept honest.',
            source: 'rule',
            consistencyScore: 42,
            streak: 4,
            ageDays: 5,
        },
        // Recovery / withdrawal-aware sample — day-3 craving peak narrative.
        ...(recoveryHabit
            ? [{
                  habit: recoveryHabit,
                  text:
                      'Day 3 — cravings peak right now. This is normal and temporary. For "Quit Smoking", exit a craving by counting your breath: in 4s, hold 7s, out 8s. This minute will pass.',
                  source: 'rule',
                  consistencyScore: 10,
                  streak: 3,
                  ageDays: 0,
              }]
            : []),
    ];
    for (const f of sampleFeedback) {
        await feedbackRepo.save(
            feedbackRepo.create({
                userId: user.id,
                habitId: f.habit.id,
                feedbackText: f.text,
                source: f.source,
                consistencyScore: f.consistencyScore,
                streak: f.streak,
                rating: 0,
                generatedAt: new Date(Date.now() - f.ageDays * 86400000),
            }),
        );
    }
    log.log(`  · ${sampleFeedback.length} AI feedback messages created`);

    log.log('Done. Demo user id: ' + DEMO_USER_ID);
    await app.close();
}

run().catch((err) => {
    // eslint-disable-next-line no-console
    console.error('Seed failed:', err);
    process.exit(1);
});

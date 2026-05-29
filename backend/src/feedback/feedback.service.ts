import { ForbiddenException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { firstValueFrom } from 'rxjs';
import { FeedbackLog } from './feedback.entity';
import { Habit } from '../habits/habit.entity';
import { TrackingService } from '../tracking/tracking.service';
import {
    computeStats,
    computeMoodInsights,
    computeDayOfWeekStrength,
    computeRecentSignals,
    daysAgoIso,
    HabitStats,
} from '../common/stats.util';

type Locale = 'en' | 'tr';
type FeedbackSource = 'claude' | 'openai' | 'rule';

interface AiEngineResponse {
    feedbackText: string;
    source: FeedbackSource;
}

@Injectable()
export class FeedbackService {
    private readonly logger = new Logger(FeedbackService.name);
    private readonly engineUrl =
        process.env.AI_ENGINE_URL || 'http://localhost:8000';

    constructor(
        @InjectRepository(FeedbackLog)
        private feedbackRepo: Repository<FeedbackLog>,
        @InjectRepository(Habit)
        private habitRepo: Repository<Habit>,
        private trackingService: TrackingService,
        private http: HttpService,
    ) { }

    async generate(
        userId: string,
        habitId?: string,
        locale: Locale = 'en',
        tone: 'gentle' | 'firm' | 'playful' | 'coach' = 'coach',
        fitness?: {
            stepsToday?: number;
            activeEnergyKcal?: number;
            exerciseMinutesToday?: number;
            workoutsThisWeek?: number;
        },
    ): Promise<FeedbackLog> {
        const since = daysAgoIso(30);
        const allLogs = await this.trackingService.getRecentLogs(userId, since);

        let habit: Habit | null = null;
        let stats: HabitStats;
        let scopedLogs = allLogs;
        if (habitId) {
            habit = await this.habitRepo.findOne({ where: { id: habitId, userId } });
            scopedLogs = allLogs.filter((l) => l.habitId === habitId);
            stats = computeStats(scopedLogs, 30, habit?.weeklyTarget ?? 7);
        } else {
            // Overall stats: averaging per-habit consistency keeps the score
            // honest. `computeStats(allLogs, …)` would collapse every habit
            // log onto a single date set and inflate the score (see
            // dashboard.service for the same fix).
            const userHabits = await this.habitRepo.find({ where: { userId, active: true } });
            const perHabitStats = userHabits.map((h) =>
                computeStats(allLogs.filter((l) => l.habitId === h.id), 30, h.weeklyTarget ?? 7),
            );
            const baseStats = computeStats(allLogs, 30);
            const avgConsistency = perHabitStats.length === 0
                ? 0
                : Math.round(
                    perHabitStats.reduce((s, x) => s + x.consistencyScore, 0) / perHabitStats.length,
                );
            stats = { ...baseStats, consistencyScore: avgConsistency };
        }

        // Richer context for the AI engine. We pass these through whether or
        // not Claude/OpenAI are reachable — the engine handles missing fields
        // gracefully, and our local fallback just ignores them.
        const mood = computeMoodInsights(scopedLogs);
        const dayPattern = computeDayOfWeekStrength(scopedLogs, 30);
        const signals = computeRecentSignals(scopedLogs);

        // Today's snapshot — only computed for overall feedback (no habitId).
        // Lets the AI say "you did A and B, still need C and D" instead of
        // generic "keep at it". For per-habit feedback we send `habitDone`
        // so the prompt can frame "you haven't checked in yet today" etc.
        const today = new Date().toISOString().slice(0, 10);
        const todaysCompletedHabitIds = new Set(
            allLogs.filter((l) => l.date === today && l.completed && !l.frozen)
                   .map((l) => l.habitId),
        );

        let todayDoneTitles: string[] = [];
        let todayPendingTitles: string[] = [];
        let habitDone: boolean | undefined = undefined;
        let habitPolarity: 'benevolent' | 'harmful' | undefined = undefined;

        if (habitId && habit) {
            habitDone = todaysCompletedHabitIds.has(habit.id);
            habitPolarity = habit.category === 'recovery' ? 'harmful' : 'benevolent';
        } else {
            const allUserHabits = await this.habitRepo.find({
                where: { userId, active: true },
            });
            for (const h of allUserHabits) {
                if (todaysCompletedHabitIds.has(h.id)) {
                    todayDoneTitles.push(h.title);
                } else {
                    todayPendingTitles.push(h.title);
                }
            }
        }

        const payload = {
            habitTitle: habit?.title,
            habitFrequency: habit?.frequency,
            habitCategory: habit?.category,
            consistencyScore: stats.consistencyScore,
            completedDays: stats.completedDays,
            totalDays: stats.totalDays,
            currentStreak: stats.currentStreak,
            locale,
            tone,
            // Richer mood / pattern context (added previously):
            moodAverage7d: mood.average7d,
            moodTrend: mood.trend,
            moodSampleSize: mood.sampleSize,
            weakestDayIndex: dayPattern.weakestDayIndex,
            strongestDayIndex: dayPattern.strongestDayIndex,
            recentNotes: signals.notes,
            recentTriggers: signals.triggers,
            // Today snapshot:
            todayDoneTitles,         // empty when habit-scoped
            todayPendingTitles,      // empty when habit-scoped
            habitDone,               // undefined when overall
            habitPolarity,           // undefined when overall
            // HealthKit-sourced fitness snapshot (forwarded straight to the
            // AI engine — only set when iOS shared HealthStore had values).
            stepsToday:           fitness?.stepsToday,
            activeEnergyKcal:     fitness?.activeEnergyKcal,
            exerciseMinutesToday: fitness?.exerciseMinutesToday,
            workoutsThisWeek:     fitness?.workoutsThisWeek,
        };

        let feedbackText: string;
        let source: FeedbackSource = 'rule';

        try {
            const { data } = await firstValueFrom(
                this.http.post<AiEngineResponse>(`${this.engineUrl}/feedback`, payload, {
                    timeout: 8000,
                }),
            );
            feedbackText = data.feedbackText;
            source = data.source;
        } catch (err) {
            this.logger.warn(`AI engine unreachable, falling back to local rule: ${err?.message}`);
            feedbackText = this.localFallback(stats, habit?.title, locale);
        }

        const record = this.feedbackRepo.create({
            userId,
            habitId: habit?.id,
            feedbackText,
            source,
            consistencyScore: stats.consistencyScore,
            streak: stats.currentStreak,
        });
        return this.feedbackRepo.save(record);
    }

    async listForUser(userId: string, limit = 20): Promise<FeedbackLog[]> {
        return this.feedbackRepo.find({
            where: { userId },
            order: { generatedAt: 'DESC' },
            take: limit,
        });
    }

    async rate(userId: string, feedbackId: string, rating: -1 | 0 | 1): Promise<FeedbackLog> {
        const record = await this.feedbackRepo.findOne({ where: { id: feedbackId } });
        if (!record) throw new NotFoundException('Feedback not found');
        if (record.userId !== userId) throw new ForbiddenException();
        record.rating = rating;
        return this.feedbackRepo.save(record);
    }

    private localFallback(stats: HabitStats, habitTitle?: string, locale: Locale = 'en'): string {
        if (locale === 'tr') {
            const subject = habitTitle ? `"${habitTitle}" alışkanlığın` : 'alışkanlıkların';
            if (stats.currentStreak >= 7) {
                return `Harika — ${subject} için üst üste ${stats.currentStreak} gün. İstikrar artık kimliğin oluyor; bugünü de küçük bir adımla taşı.`;
            }
            if (stats.consistencyScore >= 70) {
                return `Güçlü ritim: son ${stats.windowDays} günde ${subject} için %${stats.consistencyScore}. Yarınki zaman dilimini şimdiden koru.`;
            }
            if (stats.consistencyScore >= 40) {
                return `Sağlam bir temel: %${stats.consistencyScore}. Bu hafta üst üste iki gün yapmayı hedefle — alışkanlıklar orada yerleşmeye başlar.`;
            }
            if (stats.completedDays === 0) {
                return `Her başlangıç sayılır. Bugün ${subject} için en küçük versiyon yeter — mükemmel plan yerine bir dakikalık başlangıç.`;
            }
            return `İlerleme doğrusal değildir. ${stats.completedDays}/${stats.totalDays} gün — bugün için tek bir küçük zafer seç, yarını o sürükler.`;
        }

        const subject = habitTitle ? `your "${habitTitle}" habit` : 'your habits';
        if (stats.currentStreak >= 7) {
            return `Outstanding — ${stats.currentStreak} days in a row on ${subject}. Consistency is becoming identity. Keep the streak alive today.`;
        }
        if (stats.consistencyScore >= 70) {
            return `Strong rhythm: ${stats.consistencyScore}% on ${subject} over the last ${stats.windowDays} days. You're building real momentum — protect tomorrow's slot.`;
        }
        if (stats.consistencyScore >= 40) {
            return `Decent baseline at ${stats.consistencyScore}% on ${subject}. Aim to stack two consecutive days this week — that's where habits start to lock in.`;
        }
        if (stats.completedDays === 0) {
            return `New beginnings count. The smallest doable version of ${subject} today is enough — a one-minute start beats a perfect plan.`;
        }
        return `Progress isn't linear. ${stats.completedDays}/${stats.totalDays} days on ${subject} — pick one tiny win for today and let it pull tomorrow with it.`;
    }
}

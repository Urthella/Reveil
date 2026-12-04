import { ForbiddenException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { firstValueFrom } from 'rxjs';
import { FeedbackLog } from './feedback.entity';
import { Habit } from '../habits/habit.entity';
import { TrackingService } from '../tracking/tracking.service';
import { avgMood7dFromLogs, computeStats, daysAgoIso, HabitStats, peakStreakFromLogs } from '../common/stats.util';

type Locale = 'en' | 'tr';
type FeedbackSource = 'claude' | 'openai' | 'groq' | 'rule';

interface AiEngineResponse {
    feedbackText: string;
    source: FeedbackSource;
}

// Screened before a free-text goal leaves for the AI engine and its LLM providers.
// shortcut: substring keywords miss paraphrases and other languages; move to a classifier if free text grows.
const CRISIS_TERMS = [
    'intihar', 'kendimi oldur', 'olmek ist', 'yasamak istemi', 'hayatima son', 'kendime zarar', 'canima kiy',
    'suicid', 'kill myself', 'end my life', 'want to die', "don't want to live", 'dont want to live',
    'self-harm', 'self harm', 'hurt myself',
];

/** Turkish-aware lower-case, then fold ı/ö/ü/ş/ç/ğ to ASCII so "ÖLMEK", "ölmek" and "olmek" all match. */
function isCrisisText(text: string): boolean {
    const folded = text.toLocaleLowerCase('tr').replace(/ı/g, 'i').normalize('NFD').replace(/\p{M}/gu, '');
    return CRISIS_TERMS.some((term) => folded.includes(term));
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
            stats = computeStats(allLogs, 30);
        }

        // Adaptive context: peak streak fuels the comeback narrative when
        // a long run was previously held; 7-day mood average lets the engine
        // soften an over-eager 'firm' tone when the user is low.
        const peakStreak = peakStreakFromLogs(scopedLogs);
        const avgMood7d = avgMood7dFromLogs(scopedLogs);

        const payload = {
            habitTitle: habit?.title,
            habitFrequency: habit?.frequency,
            habitCategory: habit?.category,
            consistencyScore: stats.consistencyScore,
            completedDays: stats.completedDays,
            totalDays: stats.totalDays,
            currentStreak: stats.currentStreak,
            peakStreak,
            avgMood7d: avgMood7d ?? undefined,
            locale,
            tone,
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
            feedbackText = this.localFallback(stats, habit?.title, locale, habit?.category);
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

    /**
     * Proxies habit-suggestion requests to the AI engine. Falls back to a
     * minimal generic three-pack when the engine is unreachable so the
     * mobile client never sees a hard failure for this discovery feature.
     */
    async suggestHabits(goal: string, locale: Locale = 'en'): Promise<{
        suggestions: Array<{
            title: string;
            frequency: 'daily' | 'weekly';
            timeOfDay: 'morning' | 'afternoon' | 'evening' | 'anytime';
            category: string;
            reason: string;
        }>;
        source: 'openai' | 'groq' | 'rule';
        /** True when the goal reads as a crisis: nothing was sent out, the client shows support lines. */
        crisis?: boolean;
    }> {
        if (isCrisisText(goal)) return { suggestions: [], source: 'rule', crisis: true };
        try {
            const { data } = await firstValueFrom(
                this.http.post<{
                    suggestions: Array<any>;
                    source: 'openai' | 'groq' | 'rule';
                }>(`${this.engineUrl}/suggest-habits`, { goal, locale }, { timeout: 8000 }),
            );
            return data;
        } catch (err) {
            this.logger.warn(`AI engine /suggest-habits unreachable: ${err?.message}`);
            const tr = locale === 'tr';
            return {
                source: 'rule',
                suggestions: [
                    {
                        title: tr ? 'Uyanır uyanmaz bir bardak su' : 'A glass of water on waking',
                        frequency: 'daily',
                        timeOfDay: 'morning',
                        category: 'health',
                        reason: tr ? 'Gece su kaybı sabah yorgunluğunu tetikler.' : 'Overnight dehydration drives morning fatigue.',
                    },
                    {
                        title: tr ? 'Öğlen 60 saniye kutu nefesi' : '60-second box breath at noon',
                        frequency: 'daily',
                        timeOfDay: 'afternoon',
                        category: 'mindfulness',
                        reason: tr ? 'Kutu nefesi parasempatik sistemi devreye sokar.' : 'Box breathing engages the parasympathetic system.',
                    },
                    {
                        title: tr ? 'Yarının ilk 3 işini bu akşam yaz' : "Write tomorrow's top 3 tonight",
                        frequency: 'daily',
                        timeOfDay: 'evening',
                        category: 'productivity',
                        reason: tr ? 'Önceden karar vermek karar yorgunluğunu öldürüyor.' : 'Pre-deciding kills decision fatigue.',
                    },
                ],
            };
        }
    }

    async rate(userId: string, feedbackId: string, rating: -1 | 0 | 1): Promise<FeedbackLog> {
        const record = await this.feedbackRepo.findOne({ where: { id: feedbackId } });
        if (!record) throw new NotFoundException('Feedback not found');
        if (record.userId !== userId) throw new ForbiddenException();
        record.rating = rating;
        return this.feedbackRepo.save(record);
    }

    /**
     * Last-resort feedback when the AI engine HTTP call fails. Mirrors the
     * `_recovery_rule_based` ladder in ai_engine/feedback.py so withdrawal-aware
     * milestone messaging works even if the Python service is down — the
     * recovery user path must never receive shame- or consistency-% framing.
     */
    private localRecoveryFallback(stats: HabitStats, habitTitle?: string, locale: Locale = 'en'): string {
        const streak = stats.currentStreak;
        const completed = stats.completedDays;
        if (locale === 'tr') {
            const subject = habitTitle ? `"${habitTitle}"` : 'bu hedef';
            if (streak >= 30) {
                return `30 gün — ${subject} için bu artık bir kimlik değişimi. Nörokimya yeniden dengelendi. Bugünü herhangi bir gün gibi yaşa.`;
            }
            if (streak >= 14) {
                return `İki hafta — ${subject} için en sert eşik geride. Beynin dopamin döngüsü yeniden ayarlanıyor. Bugün için tetikleyicilerinden uzak bir saat planla.`;
            }
            if (streak >= 7) {
                return `Bir hafta — istatistiksel olarak nüksün en yoğun olduğu pencereyi geçtin. ${subject} için bugün küçük bir ödül seç: yürüyüş, telefon görüşmesi, sıcak duş.`;
            }
            if (streak >= 3) {
                return `3. gün — istek krizleri şu an en yüksek. Bu normal ve geçici. ${subject} için bir krizden çıkmanın yolu nefes saymaktan geçer: 4 al, 7 tut, 8 ver.`;
            }
            if (streak >= 1) {
                return `İlk 24 saat — vücudun temizleniyor. ${subject} için bugün hedef sadece *bugün*. Bir bardak su, bir derin nefes, bir destekçi mesajı yeter.`;
            }
            if (completed === 0) {
                return `Başlamak — ${subject} için en zor adım bu. Nüks öğrenme, başarısızlık değildir. Saat 23:59'a kadar, sadece sonraki 1 saati hedefle. Bir destek hattı arıyorsan ekrandaki butona dokun — yargılayan kimse yok.`;
            }
            return `İyileşme doğrusal değildir. ${subject} için bugüne kadar ${completed} temiz gün — bu sayılar silinmedi, sende. Şimdiki hedef: önümüzdeki 2 saat.`;
        }

        const subject = habitTitle ? `"${habitTitle}"` : 'this goal';
        if (streak >= 30) {
            return `Day 30 — for ${subject}, this is identity, not effort. Your neurochemistry has largely rebalanced. Live today like any day.`;
        }
        if (streak >= 14) {
            return `Two weeks — for ${subject}, the hardest threshold is behind you. Your brain's dopamine loop is recalibrating. Plan one trigger-free hour into today.`;
        }
        if (streak >= 7) {
            return `One week — statistically you've passed the densest relapse window. For ${subject}, pick a small reward today: a walk, a call, a hot shower.`;
        }
        if (streak >= 3) {
            return `Day 3 — cravings peak right now. This is normal and temporary. For ${subject}, exit a craving by counting your breath: in 4s, hold 7s, out 8s.`;
        }
        if (streak >= 1) {
            return `First 24 hours — your body is clearing. For ${subject}, today's only goal is *today*. A glass of water, a deep breath, a message to someone who supports you.`;
        }
        if (completed === 0) {
            return `Starting is the hardest part of ${subject}. A relapse is learning, not failure. Until 23:59 tonight, target only the next hour. If you need a crisis line, tap the button on screen — no judgment lives there.`;
        }
        return `Recovery is not linear. ${completed} clean days so far on ${subject} — those don't disappear. Aim: the next 2 hours. Then another 2 hours.`;
    }

    private localFallback(stats: HabitStats, habitTitle?: string, locale: Locale = 'en', habitCategory?: string): string {
        if ((habitCategory ?? '').toLowerCase() === 'recovery') {
            return this.localRecoveryFallback(stats, habitTitle, locale);
        }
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

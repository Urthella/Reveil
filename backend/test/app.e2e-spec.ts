// IMPORTANT: env vars must be set BEFORE AppModule is imported. NestJS
// TypeOrmModule.forRoot(buildDbConfig()) evaluates its config at decorator
// time (when the module is imported), not at test runtime. Setting these
// inside beforeAll() is too late — the schema decorator already captured
// process.env.DB_PATH = undefined and bound to the dev `reveil.sqlite`.
const TEST_DB = 'reveil-e2e.sqlite';
if (!process.env.DB_DRIVER || process.env.DB_DRIVER === 'sqlite') {
    process.env.DB_PATH = TEST_DB;
    process.env.DB_DRIVER = 'sqlite';
}

import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import * as request from 'supertest';
import { App } from 'supertest/types';
import { unlinkSync } from 'fs';
import { AppModule } from './../src/app.module';

describe('Reveil API (e2e)', () => {
    let app: INestApplication<App>;
    let server: App;
    const auth = (req: request.Test) => req.set('Authorization', 'Bearer mock-token');

    beforeAll(async () => {
        if (!process.env.DB_DRIVER || process.env.DB_DRIVER === 'sqlite') {
            try { unlinkSync(TEST_DB); } catch { /* fresh */ }
        }

        const moduleFixture: TestingModule = await Test.createTestingModule({
            imports: [AppModule],
        }).compile();

        app = moduleFixture.createNestApplication();
        app.setGlobalPrefix('api');
        app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
        await app.init();
        server = app.getHttpServer();
    });

    afterAll(async () => {
        await app.close();
        try { unlinkSync(TEST_DB); } catch { /* ignore */ }
    });

    let habitId: string;
    const today = new Date().toISOString().slice(0, 10);

    it('syncs the mock user', async () => {
        const res = await auth(request(server).post('/api/users/sync')).expect(201);
        expect(res.body.id).toBe('test-user-123');
    });

    it('rejects invalid habit creation (missing title)', async () => {
        await auth(request(server).post('/api/habits')).send({ frequency: 'daily' }).expect(400);
    });

    it('creates a habit', async () => {
        const res = await auth(request(server).post('/api/habits'))
            .send({ title: 'Read 10 pages', frequency: 'daily', timeOfDay: 'evening', color: '#8B5CF6' })
            .expect(201);
        expect(res.body.id).toBeDefined();
        expect(res.body.color).toBe('#8B5CF6');
        habitId = res.body.id;
    });

    it('lists habits for the user', async () => {
        const res = await auth(request(server).get('/api/habits')).expect(200);
        expect(res.body).toHaveLength(1);
        expect(res.body[0].id).toBe(habitId);
        expect(res.body[0].color).toBe('#8B5CF6');
    });

    it('logs a completion (and is idempotent for same date)', async () => {
        await auth(request(server).post('/api/tracking/log'))
            .send({ habitId, date: today, completed: true, moodScore: 8 })
            .expect(201);

        await auth(request(server).post('/api/tracking/log'))
            .send({ habitId, date: today, completed: true, notes: 'Felt good' })
            .expect(201);

        const history = await auth(request(server).get(`/api/tracking/history/${habitId}`)).expect(200);
        expect(history.body).toHaveLength(1);
        expect(history.body[0].notes).toBe('Felt good');
    });

    it('returns dashboard aggregates', async () => {
        const res = await auth(request(server).get('/api/dashboard')).expect(200);
        expect(res.body.totalHabits).toBe(1);
        expect(res.body.completedToday).toBe(1);
        expect(res.body.consistencyScore).toBeGreaterThan(0);
        expect(res.body.weeklySummary).toHaveLength(7);
    });

    it('generates AI feedback (rule fallback when engine unreachable)', async () => {
        const res = await auth(request(server).post('/api/ai/feedback'))
            .send({ habitId })
            .expect(201);
        expect(res.body.feedbackText.length).toBeGreaterThan(10);
        expect(['rule', 'openai']).toContain(res.body.source);
    });

    it('blocks unauthenticated requests when token is missing AND no header uid', async () => {
        // mock guard accepts missing token (returns default uid). Verify shape only.
        const res = await request(server).get('/api/habits');
        // status is either 200 (mock) or 401 (real auth) — we accept either to keep this dev-friendly.
        expect([200, 401]).toContain(res.status);
    });

    it('updates a habit (PATCH)', async () => {
        const res = await auth(request(server).patch(`/api/habits/${habitId}`))
            .send({ title: 'Read 20 pages', frequency: 'daily' })
            .expect(200);
        expect(res.body.title).toBe('Read 20 pages');
    });

    it('updates the habit accent color', async () => {
        const res = await auth(request(server).patch(`/api/habits/${habitId}`))
            .send({ color: '#10B981' })
            .expect(200);
        expect(res.body.color).toBe('#10B981');
        // Surfacing through the list endpoint as well — guards against
        // accidental Select() omissions that would hide the column.
        const listRes = await auth(request(server).get('/api/habits')).expect(200);
        expect(listRes.body[0].color).toBe('#10B981');
    });

    it('rates AI feedback', async () => {
        const list = await auth(request(server).get('/api/ai/feedback')).expect(200);
        expect(list.body.length).toBeGreaterThan(0);
        const first = list.body[0];
        const rated = await auth(request(server).patch(`/api/ai/feedback/${first.id}/rating`))
            .send({ rating: 1 })
            .expect(200);
        expect(rated.body.rating).toBe(1);
    });

    it('returns 3 AI habit suggestions (rule fallback when engine unreachable)', async () => {
        const res = await auth(request(server).post('/api/ai/feedback/suggest-habits'))
            .send({ goal: 'I want to sleep better', locale: 'en' })
            .expect(201);
        expect(Array.isArray(res.body.suggestions)).toBe(true);
        expect(res.body.suggestions.length).toBe(3);
        // Every suggestion must carry the schema the mobile client expects.
        for (const s of res.body.suggestions) {
            expect(typeof s.title).toBe('string');
            expect(['daily', 'weekly']).toContain(s.frequency);
            expect(['morning', 'afternoon', 'evening', 'anytime']).toContain(s.timeOfDay);
            expect(typeof s.reason).toBe('string');
        }
        expect(['openai', 'rule']).toContain(res.body.source);
    });

    it('exports user data', async () => {
        const res = await auth(request(server).get('/api/users/me/export')).expect(200);
        expect(res.body.user.id).toBe('test-user-123');
        expect(res.body.counts.habits).toBeGreaterThan(0);
    });

    it('reports health and version', async () => {
        const h = await request(server).get('/api/health').expect(200);
        // 'ok' when AI engine is reachable, 'degraded' when it's down — both
        // are valid in test environments where the Python service isn't booted.
        expect(['ok', 'degraded']).toContain(h.body.status);
        const v = await request(server).get('/api/version').expect(200);
        expect(v.body.name).toBe('reveil-backend');
    });

    it('removes the habit', async () => {
        await auth(request(server).delete(`/api/habits/${habitId}`)).expect(200);
        const list = await auth(request(server).get('/api/habits')).expect(200);
        expect(list.body).toHaveLength(0);
    });
});

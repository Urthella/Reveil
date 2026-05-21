import { Controller, Get } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { HttpService } from '@nestjs/axios';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { SkipThrottle } from '@nestjs/throttler';
import { firstValueFrom, timeout, catchError, of } from 'rxjs';
import { execSync } from 'child_process';

function safeGitSha(): string {
    if (process.env.GIT_SHA) return process.env.GIT_SHA;
    try {
        // Best-effort — works in dev. EAS / CI builds should inject GIT_SHA.
        return execSync('git rev-parse --short HEAD', { cwd: process.cwd(), encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    } catch {
        return 'unknown';
    }
}

function safeBuildTime(): string {
    if (process.env.BUILD_TIME) return process.env.BUILD_TIME;
    try {
        return execSync('git log -1 --format=%cd --date=iso-strict', { cwd: process.cwd(), encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    } catch {
        return new Date().toISOString();
    }
}

@ApiTags('health')
@SkipThrottle()
@Controller()
export class HealthController {
    private readonly startedAt = Date.now();
    private readonly version = process.env.APP_VERSION || '1.0.0';
    private readonly gitSha = safeGitSha();
    private readonly buildTime = safeBuildTime();
    private readonly aiEngineUrl = process.env.AI_ENGINE_URL || 'http://localhost:8000';

    constructor(@InjectDataSource() private readonly ds: DataSource, private readonly http: HttpService) { }

    @Get('health')
    async health() {
        let dbOk = false;
        try {
            await this.ds.query('SELECT 1');
            dbOk = true;
        } catch {
            dbOk = false;
        }

        // Soft AI engine ping — degraded if AI is down but the API still works.
        const t0 = Date.now();
        const ai$ = this.http.get<{ ok?: boolean }>(`${this.aiEngineUrl}/health`).pipe(
            timeout(1500),
            catchError(() => of(null)),
        );
        const aiResp = await firstValueFrom(ai$);
        const aiLatencyMs = Date.now() - t0;
        const aiOk = !!aiResp?.data?.ok;

        return {
            status: dbOk && aiOk ? 'ok' : dbOk ? 'degraded' : 'down',
            db: dbOk,
            aiEngine: { ok: aiOk, latencyMs: aiLatencyMs },
            uptimeSeconds: Math.floor((Date.now() - this.startedAt) / 1000),
            timestamp: new Date().toISOString(),
        };
    }

    @Get('version')
    version_() {
        return {
            name: 'reveil-backend',
            version: this.version,
            commit: this.gitSha,
            builtAt: this.buildTime,
            node: process.version,
        };
    }
}

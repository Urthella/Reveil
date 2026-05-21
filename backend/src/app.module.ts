import { Module } from '@nestjs/common';
import { TypeOrmModule, TypeOrmModuleOptions } from '@nestjs/typeorm';
import { ScheduleModule } from '@nestjs/schedule';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { APP_GUARD } from '@nestjs/core';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { HabitsModule } from './habits/habits.module';
import { TrackingModule } from './tracking/tracking.module';
import { FeedbackModule } from './feedback/feedback.module';
import { DashboardModule } from './dashboard/dashboard.module';
import { NotificationsModule } from './notifications/notifications.module';
import { HealthModule } from './health/health.module';
import { InsightsModule } from './insights/insights.module';
import { DigestModule } from './digest/digest.module';
import { AuditModule } from './audit/audit.module';
import { AppController } from './app.controller';
import { AppService } from './app.service';

function buildDbConfig(): TypeOrmModuleOptions {
  const driver = (process.env.DB_DRIVER ?? 'sqlite').toLowerCase();
  const common = {
    autoLoadEntities: true,
    synchronize: process.env.DB_SYNC !== 'false',
  } as const;

  if (driver === 'postgres') {
    return {
      type: 'postgres',
      host: process.env.DB_HOST ?? 'localhost',
      port: Number(process.env.DB_PORT ?? 5432),
      username: process.env.DB_USER ?? 'postgres',
      password: process.env.DB_PASSWORD ?? 'postgres',
      database: process.env.DB_NAME ?? 'reveil',
      ...common,
    };
  }

  return {
    type: 'sqlite',
    database: process.env.DB_PATH ?? 'reveil.sqlite',
    ...common,
  };
}

@Module({
  imports: [
    ScheduleModule.forRoot(),
    ThrottlerModule.forRoot([
      // Single 300/min bucket. AI endpoints opt into tighter caps via
      // @Throttle({ default: { limit: N, ttl: 60_000 } }) — this REPLACES
      // the limit for that route only, leaving everything else at 300.
      //
      // History: we used to declare a second named bucket ('ai' at 5/min)
      // here, but nestjs/throttler v5+ applies EVERY named bucket to EVERY
      // request unless explicitly skipped. That made every Mark Done /
      // Refresh / focus tick the ai counter, so after a few AI Generate
      // clicks the whole app would 429 on totally unrelated calls.
      // One bucket + per-route overrides gives the same protection without
      // the cross-talk.
      { name: 'default', ttl: 60_000, limit: 300 },
    ]),
    TypeOrmModule.forRoot(buildDbConfig()),
    AuthModule,
    UsersModule,
    HabitsModule,
    TrackingModule,
    FeedbackModule,
    DashboardModule,
    NotificationsModule,
    HealthModule,
    InsightsModule,
    DigestModule,
    AuditModule,
  ],
  controllers: [AppController],
  providers: [AppService, { provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule { }

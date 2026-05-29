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
import { DemoModule } from './demo/demo.module';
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
      // Demo-day generous limits. NestJS throttler applies EVERY named
      // throttler to EVERY route unless overridden — so a tight 'ai' cap
      // here would trip on plain dashboard/history GETs once the user
      // browses fast. The AI endpoint's own @Throttle decorator clamps
      // it back down to a safe value for Claude/Groq quota protection
      // (see feedback.controller.ts).
      { name: 'default', ttl: 60_000, limit: 5000 },
      { name: 'ai', ttl: 60_000, limit: 5000 },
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
    DemoModule,
  ],
  controllers: [AppController],
  providers: [AppService, { provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule { }

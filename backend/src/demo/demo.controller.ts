import { Controller, ForbiddenException, Post, Request, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { HabitLog } from '../tracking/habit-log.entity';
import { AuthGuard } from '../auth/auth.guard';

/// Convenience endpoints used only during the jury demo. Hard-guarded to the
/// `demo-user` account so a leaked endpoint can't be used to wipe a real user.
@ApiTags('demo')
@UseGuards(AuthGuard)
@SkipThrottle()
@Controller('demo')
export class DemoController {
    constructor(
        @InjectRepository(HabitLog)
        private readonly logsRepo: Repository<HabitLog>,
    ) { }

    /// Delete every habit_log row whose date == today for the demo user.
    /// Lets the iOS client call this on sign-in so the jury always sees a
    /// fresh "0/12 today" slate, regardless of who tested the build before.
    @Post('reset-today')
    async resetToday(@Request() req: any): Promise<{ deleted: number; date: string }> {
        const userId = req.user?.uid;
        if (userId !== 'demo-user') {
            throw new ForbiddenException('Demo reset only available to demo-user.');
        }
        const today = new Date().toISOString().slice(0, 10);
        const result = await this.logsRepo
            .createQueryBuilder()
            .delete()
            .from(HabitLog)
            .where('userId = :userId', { userId })
            .andWhere('date = :today', { today })
            .execute();
        return { deleted: result.affected ?? 0, date: today };
    }
}

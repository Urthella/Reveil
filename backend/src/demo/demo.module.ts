import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { HabitLog } from '../tracking/habit-log.entity';
import { AuthModule } from '../auth/auth.module';
import { DemoController } from './demo.controller';

@Module({
    imports: [TypeOrmModule.forFeature([HabitLog]), AuthModule],
    controllers: [DemoController],
})
export class DemoModule { }

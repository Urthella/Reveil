import { Controller, Delete, Get, Post, Body, Param, UseGuards, Request } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import { TrackingService } from './tracking.service';
import { CreateLogDto } from './dto/create-log.dto';
import { AuthGuard } from '../auth/auth.guard';

@ApiTags('tracking')
@ApiBearerAuth()
@Controller('tracking')
@UseGuards(AuthGuard)
export class TrackingController {
    constructor(private readonly trackingService: TrackingService) { }

    @Post('log')
    logCompletion(@Body() createLogDto: CreateLogDto, @Request() req) {
        return this.trackingService.logCompletion(createLogDto, req.user.uid);
    }

    @Delete('log/:id')
    deleteLog(@Param('id') id: string, @Request() req) {
        return this.trackingService.deleteLog(id, req.user.uid);
    }

    // Dashboard fan-outs one /tracking/history call per habit on every screen
    // focus to aggregate mood data. With multiple habits + rapid refocus the
    // default 300/min cap can briefly throttle reads; writes (POST/DELETE
    // above) still ride the default throttler so abuse is still bounded.
    @SkipThrottle()
    @Get('history/:habitId')
    getHistory(@Param('habitId') habitId: string, @Request() req) {
        return this.trackingService.getHistory(habitId, req.user.uid);
    }
}

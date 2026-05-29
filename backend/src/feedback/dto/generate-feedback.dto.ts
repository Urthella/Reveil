import { IsIn, IsInt, IsOptional, IsUUID, Min } from 'class-validator';

export class GenerateFeedbackDto {
    @IsOptional()
    @IsUUID()
    habitId?: string;

    @IsOptional()
    @IsIn(['en', 'tr'])
    locale?: 'en' | 'tr';

    @IsOptional()
    @IsIn(['gentle', 'firm', 'playful', 'coach'])
    tone?: 'gentle' | 'firm' | 'playful' | 'coach';

    // HealthKit-sourced fitness snapshot. All optional — backend forwards
    // them to the AI engine for richer coach prompts when the client has
    // Apple Health access and chose to share.
    @IsOptional() @IsInt() @Min(0) stepsToday?: number;
    @IsOptional() @IsInt() @Min(0) activeEnergyKcal?: number;
    @IsOptional() @IsInt() @Min(0) exerciseMinutesToday?: number;
    @IsOptional() @IsInt() @Min(0) workoutsThisWeek?: number;
}

import { IsIn, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class SuggestHabitsDto {
    @IsString()
    @MinLength(2)
    @MaxLength(200)
    goal: string;

    @IsOptional()
    @IsIn(['en', 'tr'])
    locale?: 'en' | 'tr';
}

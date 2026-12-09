import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsDateString,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
} from 'class-validator';

export class CreateInquiryDto {
  /** 团队单时可为空：由平台在团队成员中选一位执行 */
  @IsOptional()
  @IsUUID()
  photographerId?: string;

  /** 团队单：客户约的是团队 */
  @IsOptional()
  @IsUUID()
  studioId?: string;

  /** 团队单里客户指定了某位成员 */
  @IsOptional()
  @IsUUID()
  preferredPhotographerId?: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(32)
  categoryCode!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(16)
  cityCode!: string;

  @IsOptional()
  @IsDateString()
  preferredDateFrom?: string;

  @IsOptional()
  @IsDateString()
  preferredDateTo?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  budgetMinCent?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  budgetMaxCent?: number;

  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  description!: string;

  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true })
  referenceMediaIds?: string[];

  @IsOptional()
  @IsString()
  @MaxLength(20)
  contactPhone?: string;

  @IsOptional()
  @IsBoolean()
  allowContact?: boolean;
}

export class QuoteDto {
  @Type(() => Number)
  @IsInt()
  @Min(0)
  amountMinCent!: number;

  @Type(() => Number)
  @IsInt()
  @Min(0)
  amountMaxCent!: number;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;
}

export class DeclineDto {
  @IsOptional()
  @IsString()
  @MaxLength(200)
  reason?: string;
}

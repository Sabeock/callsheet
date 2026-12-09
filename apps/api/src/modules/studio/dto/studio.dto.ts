import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

export class ApplyStudioDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  name!: string;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  nameEn?: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(16)
  cityCode!: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1990)
  @Max(2100)
  foundedYear?: number;

  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  tagline!: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  intro?: string;

  // 团队配置
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(500)
  headcount!: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  businessCount?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  executionCount?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  photographerCount?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  postCount?: number;

  // 能力
  @IsArray()
  @IsString({ each: true })
  categories!: string[];

  @IsArray()
  @IsString({ each: true })
  styles!: string[];

  @IsArray()
  @IsString({ each: true })
  serviceCities!: string[];

  @IsOptional()
  @IsBoolean()
  acceptsTravel?: boolean;

  // 资质
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  legalName!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  licenseNo!: string;

  @IsString()
  @IsNotEmpty()
  licenseImageUrl!: string;

  @IsArray()
  @IsString({ each: true })
  invoiceTypes!: string[];

  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  bankName!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  bankAccount!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  bankAccountName!: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  partners?: string[];
}

export class UpdateStudioDto {
  @IsOptional()
  @IsString()
  @MaxLength(64)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  tagline?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  intro?: string;

  @IsOptional()
  @IsString()
  @MaxLength(16)
  cityCode?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  styles?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  servicesCities?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  partners?: string[];

  @IsOptional()
  @IsBoolean()
  pricePublic?: boolean;

  @IsOptional()
  @IsBoolean()
  acceptsTravel?: boolean;
}

export class StudioAvailabilityDto {
  @IsString()
  @IsNotEmpty()
  date!: string;

  @IsIn(['available', 'booked', 'tentative', 'unavailable'])
  status!: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  note?: string;
}

export class StudioAvailabilityBatchDto {
  @IsArray()
  items!: StudioAvailabilityDto[];
}

/** 团队报价规则（旗下成员共用），允许团队自己改 */
export class UpdateStudioRulesDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(99)
  bulkMinPieces?: number;

  /** 0.9 表示 9 折 */
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0.1)
  @Max(1)
  bulkDiscountRate?: number;

  /** 0.1 表示 +10% */
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(2)
  rushSurchargeRate?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(99)
  groupMinPersons?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(2)
  groupSurchargeRate?: number;

  /** 是否对外展示这三条规则 */
  @IsOptional()
  @IsBoolean()
  showBulkDiscount?: boolean;

  @IsOptional()
  @IsBoolean()
  showRushSurcharge?: boolean;

  @IsOptional()
  @IsBoolean()
  showGroupSurcharge?: boolean;
}

/** 报价项：名称由摄影师/团队自己定（手机片、相机片、日常、商业……） */
export class MemberRateItemDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  title!: string;

  /** 单位：分。留空表示面议 */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  priceCent?: number;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  note?: string;
}

export class SetMemberRatesDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => MemberRateItemDto)
  rates!: MemberRateItemDto[];
}

export class RejectStudioDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reason!: string;
}

export class SetStudioLevelDto {
  @IsIn(['brand', 'certified', 'onboarding'])
  level!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reason!: string;
}

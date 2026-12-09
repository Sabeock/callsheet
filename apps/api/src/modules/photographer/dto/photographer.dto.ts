import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsDateString,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

export class ApplyPhotographerDto {
  /** 邀请码已改为选填：前期靠人工审核控制供给质量 */
  @IsOptional()
  @IsString()
  @MaxLength(32)
  inviteCode?: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  displayName!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(16)
  cityCode!: string;

  @IsArray()
  @IsString({ each: true })
  styles!: string[];

  /**
   * 抖音主页链接（必填）。示例：
   * https://www.douyin.com/user/MS4wLjABAAAAxxxx
   * 用于：主页跳转 + 入驻时人工核验作品真伪
   */
  @IsString()
  @IsNotEmpty()
  @MaxLength(512)
  douyinProfile!: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(60)
  experienceYears?: number;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  bio?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  equipment?: string;
}

export class UpdatePhotographerDto {
  @IsOptional()
  @IsString()
  @MaxLength(64)
  displayName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(16)
  cityCode?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  styles?: string[];

  @IsOptional()
  @IsString()
  @MaxLength(512)
  douyinProfile?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(60)
  experienceYears?: number;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  bio?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  equipment?: string;

  @IsOptional()
  @IsBoolean()
  acceptingOrders?: boolean;

  /** 是否公开报价（头部摄影师可关闭，详情页显示"面议"） */
  @IsOptional()
  @IsBoolean()
  pricePublic?: boolean;
}

export class RejectPhotographerDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reason!: string;
}

/** 审核通过时可同时定级 */
export class ApprovePhotographerDto {
  @IsOptional()
  @IsIn(['S', 'A', 'B', 'C'])
  level?: string;
}

/** 状态干预：暂停 / 下架 / 封禁 / 恢复 */
export class ModeratePhotographerDto {
  @IsIn(['suspend', 'resume', 'hide', 'unhide', 'ban', 'unban'])
  action!: 'suspend' | 'resume' | 'hide' | 'unhide' | 'ban' | 'unban';

  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reason!: string;
}

/** 平台认证等级调整 */
export class SetLevelDto {
  @IsIn(['S', 'A', 'B', 'C'])
  level!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reason!: string;
}

/** 档期：按天维护，halfDay 区分全天/上午/下午 */
export class UpsertAvailabilityDto {
  @IsDateString()
  date!: string;

  @IsIn(['available', 'booked', 'tentative', 'unavailable'])
  status!: string;

  @IsOptional()
  @IsIn(['full', 'am', 'pm'])
  halfDay?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  note?: string;
}

export class BatchAvailabilityDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => UpsertAvailabilityDto)
  items!: UpsertAvailabilityDto[];
}

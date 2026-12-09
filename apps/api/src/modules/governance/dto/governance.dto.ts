import { Type } from 'class-transformer';
import { IsBoolean, IsIn, IsInt, IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength, Min } from 'class-validator';

export class CreateComplaintDto {
  /** 目前只支持投诉摄影师 */
  @IsIn(['photographer'])
  targetType!: string;

  @IsUUID()
  targetId!: string;

  @IsIn(['quality', 'no_show', 'delay', 'attitude', 'copyright', 'fraud', 'other'])
  reasonCode!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  description!: string;
}

export class HandleComplaintDto {
  @IsIn(['dismiss', 'warn', 'suspend', 'hide', 'ban'])
  action!: 'dismiss' | 'warn' | 'suspend' | 'hide' | 'ban';

  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reason!: string;

  /** 是否把处理结果告知摄影师（投诉本身对其不可见） */
  @IsOptional()
  @IsBoolean()
  notify?: boolean;
}

export class CreateAppealDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  reason!: string;
}

export class HandleAppealDto {
  @IsBoolean()
  approved!: boolean;

  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reason!: string;
}

export class AdminPageQuery {
  @IsOptional()
  @IsString()
  status?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;
}

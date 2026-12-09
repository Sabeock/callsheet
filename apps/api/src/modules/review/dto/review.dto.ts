import { IsArray, IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min } from 'class-validator';

export class CreateReviewDto {
  @IsUUID()
  orderId!: string;

  @IsInt()
  @Min(1)
  @Max(5)
  scoreOverall!: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(5)
  scoreProfessional?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(5)
  scoreCommunication?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(5)
  scoreQuality?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(5)
  scoreDelivery?: number;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  content?: string;

  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true })
  mediaIds?: string[];
}

export class ReplyReviewDto {
  @IsString()
  @MaxLength(500)
  content!: string;
}

export class CancelOrderDto {
  @IsOptional()
  @IsString()
  @MaxLength(200)
  reason?: string;
}

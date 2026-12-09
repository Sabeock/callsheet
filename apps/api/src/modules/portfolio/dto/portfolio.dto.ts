import { Type } from 'class-transformer';
import { IsIn, IsInt, IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength, Min } from 'class-validator';

export class CreateAlbumDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  title!: string;
}

export class UpdateAlbumDto {
  @IsOptional()
  @IsString()
  @MaxLength(64)
  title?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  sort?: number;

  @IsOptional()
  @IsIn(['draft', 'published', 'hidden'])
  status?: string;

  @IsOptional()
  @IsUUID()
  coverMediaId?: string;
}

export class UploadMediaDto {
  @IsOptional()
  @IsUUID()
  albumId?: string;
}

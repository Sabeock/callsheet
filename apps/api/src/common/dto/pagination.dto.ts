import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Max, Min } from 'class-validator';

/** 游标分页：cursor 为上一页最后一条的 createdAt ISO 字符串 */
export class CursorPageQuery {
  @IsOptional()
  @IsString()
  cursor?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limit?: number = 20;

  get take(): number {
    return this.limit ?? 20;
  }

  get cursorDate(): Date | undefined {
    if (!this.cursor) return undefined;
    const d = new Date(this.cursor);
    return Number.isNaN(d.getTime()) ? undefined : d;
  }
}

export interface PageResult<T> {
  items: T[];
  nextCursor: string | null;
  hasMore: boolean;
}

export function toPage<T extends { createdAt: Date }>(rows: T[], limit: number): PageResult<T> {
  const hasMore = rows.length > limit;
  const items = hasMore ? rows.slice(0, limit) : rows;
  const last = items[items.length - 1];
  return {
    items,
    hasMore,
    nextCursor: hasMore && last ? last.createdAt.toISOString() : null,
  };
}

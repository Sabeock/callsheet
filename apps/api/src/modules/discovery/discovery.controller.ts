import { Controller, Get, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Public } from '../../common/decorators/public.decorator';
import type { CursorPageQuery } from '../../common/dto/pagination.dto';
import { DiscoveryService } from './discovery.service';

@ApiTags('发现')
@Controller('discovery')
export class DiscoveryController {
  constructor(private readonly discovery: DiscoveryService) {}

  @Public()
  @Get('home')
  @ApiOperation({ summary: '首页聚合数据' })
  home() {
    return this.discovery.home();
  }

  @Public()
  @Get('categories')
  @ApiOperation({ summary: '拍摄类型' })
  categories() {
    return this.discovery.categories();
  }

  @Public()
  @Get('styles')
  @ApiOperation({ summary: '风格标签（视觉 / 场景）' })
  styles() {
    return this.discovery.styles();
  }

  @Public()
  @Get('cities')
  @ApiOperation({ summary: '城市列表' })
  cities() {
    return this.discovery.cities();
  }

  @Public()
  @Get('photographers')
  @ApiOperation({ summary: '摄影师列表（城市/品类/风格/等级/档期反搜）' })
  photographers(
    @Query('cityCode') cityCode?: string,
    @Query('categoryCode') categoryCode?: string,
    @Query('style') style?: string,
    @Query('level') level?: string,
    @Query('availableDate') availableDate?: string,
    @Query('keyword') keyword?: string,
    @Query('cursor') cursor?: string,
    @Query('limit') limit?: string,
  ) {
    return this.discovery.listPhotographers({
      cityCode,
      categoryCode,
      style,
      level,
      availableDate,
      keyword,
      cursor,
      limit: limit ? Number(limit) : 20,
    } as unknown as CursorPageQuery);
  }

  @Public()
  @Get('albums')
  @ApiOperation({ summary: '作品集列表' })
  albums(
    @Query('photographerId') photographerId?: string,
    @Query('cursor') cursor?: string,
    @Query('limit') limit?: string,
  ) {
    return this.discovery.listAlbums({
      photographerId,
      cursor,
      limit: limit ? Number(limit) : 20,
    } as unknown as CursorPageQuery);
  }
}

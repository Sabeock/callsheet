import { Controller, Delete, Get, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AuthUser } from '../../common/types/auth-user';
import { FavoriteService } from './favorite.service';

@ApiTags('收藏')
@ApiBearerAuth()
@Controller('favorites')
export class FavoriteController {
  constructor(private readonly favorites: FavoriteService) {}

  @Get()
  @ApiOperation({ summary: '我的收藏' })
  list(@CurrentUser() user: AuthUser) {
    return this.favorites.list(user.id);
  }

  @Post(':photographerId')
  @ApiOperation({ summary: '收藏摄影师' })
  add(@CurrentUser() user: AuthUser, @Param('photographerId') photographerId: string) {
    return this.favorites.add(user.id, photographerId);
  }

  @Delete(':photographerId')
  @ApiOperation({ summary: '取消收藏' })
  remove(@CurrentUser() user: AuthUser, @Param('photographerId') photographerId: string) {
    return this.favorites.remove(user.id, photographerId);
  }

  @Get(':photographerId/status')
  @ApiOperation({ summary: '是否已收藏' })
  status(@CurrentUser() user: AuthUser, @Param('photographerId') photographerId: string) {
    return this.favorites.isFavorited(user.id, photographerId);
  }
}

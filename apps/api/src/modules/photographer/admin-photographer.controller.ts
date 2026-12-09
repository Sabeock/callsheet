import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { AuthUser } from '../../common/types/auth-user';
import {
  ApprovePhotographerDto,
  ModeratePhotographerDto,
  RejectPhotographerDto,
  SetLevelDto,
} from './dto/photographer.dto';
import { PhotographerService } from './photographer.service';

@ApiTags('运营后台-摄影师管理')
@ApiBearerAuth()
@Controller('admin/photographers')
export class AdminPhotographerController {
  constructor(private readonly photographers: PhotographerService) {}

  @Roles('admin')
  @Get()
  @ApiOperation({ summary: '摄影师列表（状态筛选 / 关键词）' })
  list(
    @Query('status') status?: string,
    @Query('keyword') keyword?: string,
    @Query('page') page = '1',
    @Query('pageSize') pageSize = '20',
  ) {
    return this.photographers.adminList(status, Number(page) || 1, Number(pageSize) || 20, keyword);
  }

  @Roles('admin')
  @Get(':id')
  @ApiOperation({ summary: '摄影师详情（运营视角）' })
  detail(@Param('id') id: string) {
    return this.photographers.adminDetail(id);
  }

  @Roles('admin')
  @Get(':id/logs')
  @ApiOperation({ summary: '操作留痕（审核 + 干预记录）' })
  logs(@Param('id') id: string) {
    return this.photographers.adminLogs(id);
  }

  @Roles('admin')
  @Post(':id/approve')
  @ApiOperation({ summary: '审核通过（可同时定级）' })
  approve(@Param('id') id: string, @CurrentUser() user: AuthUser, @Body() dto: ApprovePhotographerDto) {
    return this.photographers.approve(id, user.id, dto.level);
  }

  @Roles('admin')
  @Post(':id/reject')
  @ApiOperation({ summary: '审核驳回' })
  reject(@Param('id') id: string, @CurrentUser() user: AuthUser, @Body() dto: RejectPhotographerDto) {
    return this.photographers.reject(id, user.id, dto.reason);
  }

  @Roles('admin')
  @Post(':id/moderate')
  @ApiOperation({ summary: '状态干预：暂停 / 下架 / 封禁 / 恢复' })
  moderate(@Param('id') id: string, @CurrentUser() user: AuthUser, @Body() dto: ModeratePhotographerDto) {
    return this.photographers.moderate(id, user.id, dto.action, dto.reason);
  }

  @Roles('admin')
  @Post(':id/level')
  @ApiOperation({ summary: '调整认证等级' })
  setLevel(@Param('id') id: string, @CurrentUser() user: AuthUser, @Body() dto: SetLevelDto) {
    return this.photographers.setLevel(id, user.id, dto.level, dto.reason);
  }
}

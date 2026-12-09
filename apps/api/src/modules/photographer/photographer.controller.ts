import { Body, Controller, Get, Param, Patch, Post, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { AuthUser } from '../../common/types/auth-user';
import { ApplyPhotographerDto, BatchAvailabilityDto, UpdatePhotographerDto } from './dto/photographer.dto';
import { PhotographerService } from './photographer.service';

@ApiTags('摄影师')
@Controller('photographers')
export class PhotographerController {
  constructor(private readonly photographers: PhotographerService) {}

  @ApiBearerAuth()
  @Post('apply')
  @ApiOperation({ summary: '提交入驻申请（需邀请码）' })
  apply(@CurrentUser() user: AuthUser, @Body() dto: ApplyPhotographerDto) {
    return this.photographers.apply(user.id, dto);
  }

  @ApiBearerAuth()
  @Post('me/resubmit')
  @ApiOperation({ summary: '被驳回后重新提交' })
  resubmit(@CurrentUser() user: AuthUser, @Body() dto: UpdatePhotographerDto) {
    return this.photographers.resubmit(user.id, dto);
  }

  @ApiBearerAuth()
  @Get('me')
  @ApiOperation({ summary: '我的摄影师档案（含草稿作品集）' })
  me(@CurrentUser() user: AuthUser) {
    return this.photographers.me(user.id);
  }

  @ApiBearerAuth()
  @Patch('me')
  @ApiOperation({ summary: '更新我的主页资料' })
  updateMe(@CurrentUser() user: AuthUser, @Body() dto: UpdatePhotographerDto) {
    return this.photographers.updateMe(user.id, dto);
  }

  @ApiBearerAuth()
  @Get('me/availability')
  @ApiOperation({ summary: '我的档期（摄影师）' })
  listAvailability(
    @CurrentUser() user: AuthUser,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    return this.photographers.listAvailability(user.id, from, to);
  }

  @ApiBearerAuth()
  @Put('me/availability')
  @ApiOperation({ summary: '批量维护档期（摄影师月历）' })
  upsertAvailability(@CurrentUser() user: AuthUser, @Body() dto: BatchAvailabilityDto) {
    return this.photographers.upsertAvailability(user.id, dto.items);
  }

  @Public()
  @Get(':id')
  @ApiOperation({ summary: '摄影师公开主页' })
  detail(@Param('id') id: string) {
    return this.photographers.publicDetail(id);
  }
}

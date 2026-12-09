import { Body, Controller, Delete, Get, Param, Patch, Post, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { AuthUser } from '../../common/types/auth-user';
import {
  ApplyStudioDto,
  RejectStudioDto,
  SetMemberRatesDto,
  SetStudioLevelDto,
  StudioAvailabilityBatchDto,
  UpdateStudioDto,
  UpdateStudioRulesDto,
} from './dto/studio.dto';
import { StudioService } from './studio.service';

@ApiTags('团队')
@Controller('studios')
export class StudioController {
  constructor(private readonly studios: StudioService) {}

  @Public()
  @Get()
  @ApiOperation({ summary: '团队列表（城市/品类/风格/档期反搜）' })
  list(
    @Query('cityCode') cityCode?: string,
    @Query('categoryCode') categoryCode?: string,
    @Query('style') style?: string,
    @Query('availableDate') availableDate?: string,
    @Query('keyword') keyword?: string,
    @Query('limit') limit?: string,
  ) {
    return this.studios.discoveryList({
      cityCode,
      categoryCode,
      style,
      availableDate,
      keyword,
      limit: limit ? Number(limit) : 20,
    });
  }

  @ApiBearerAuth()
  @Post('apply')
  @ApiOperation({ summary: '团队入驻申请' })
  apply(@CurrentUser() user: AuthUser, @Body() dto: ApplyStudioDto) {
    return this.studios.apply(user.id, dto);
  }

  @ApiBearerAuth()
  @Get('me')
  @ApiOperation({ summary: '我的团队' })
  me(@CurrentUser() user: AuthUser) {
    return this.studios.me(user.id);
  }

  @ApiBearerAuth()
  @Patch('me')
  @ApiOperation({ summary: '更新团队资料' })
  updateMe(@CurrentUser() user: AuthUser, @Body() dto: UpdateStudioDto) {
    return this.studios.updateMe(user.id, dto);
  }

  @ApiBearerAuth()
  @Put('me/rules')
  @ApiOperation({ summary: '更新团队报价规则' })
  updateRules(@CurrentUser() user: AuthUser, @Body() dto: UpdateStudioRulesDto) {
    return this.studios.updateRules(user.id, dto);
  }

  @ApiBearerAuth()
  @Get('me/availability')
  @ApiOperation({ summary: '团队档期' })
  listAvailability(
    @CurrentUser() user: AuthUser,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    return this.studios.listAvailability(user.id, from, to);
  }

  @ApiBearerAuth()
  @Put('me/availability')
  @ApiOperation({ summary: '批量维护团队档期' })
  upsertAvailability(@CurrentUser() user: AuthUser, @Body() dto: StudioAvailabilityBatchDto) {
    return this.studios.upsertAvailability(user.id, dto.items);
  }

  @ApiBearerAuth()
  @Get('me/members')
  @ApiOperation({ summary: '团队成员列表' })
  members(@CurrentUser() user: AuthUser) {
    return this.studios.listMembers(user.id);
  }

  @ApiBearerAuth()
  @Post('me/members')
  @ApiOperation({ summary: '添加成员' })
  addMember(@CurrentUser() user: AuthUser, @Body() body: { photographerId: string; role?: string }) {
    return this.studios.addMember(user.id, body.photographerId, body.role);
  }

  @ApiBearerAuth()
  @Delete('me/members/:photographerId')
  @ApiOperation({ summary: '移除成员' })
  removeMember(@CurrentUser() user: AuthUser, @Param('photographerId') photographerId: string) {
    return this.studios.removeMember(user.id, photographerId);
  }

  @ApiBearerAuth()
  @Get('me/members/:photographerId')
  @ApiOperation({ summary: '成员详情（档期 + 报价）' })
  memberDetail(@CurrentUser() user: AuthUser, @Param('photographerId') photographerId: string) {
    return this.studios.memberDetail(user.id, photographerId);
  }

  @ApiBearerAuth()
  @Put('me/members/:photographerId/availability')
  @ApiOperation({ summary: '团队修改成员档期' })
  updateMemberAvailability(
    @CurrentUser() user: AuthUser,
    @Param('photographerId') photographerId: string,
    @Body() dto: StudioAvailabilityBatchDto,
  ) {
    return this.studios.updateMemberAvailability(user.id, photographerId, dto.items);
  }

  @ApiBearerAuth()
  @Put('me/members/:photographerId/rates')
  @ApiOperation({ summary: '团队给成员定价（日常/商业/广告）' })
  setMemberRates(
    @CurrentUser() user: AuthUser,
    @Param('photographerId') photographerId: string,
    @Body() dto: SetMemberRatesDto,
  ) {
    return this.studios.setMemberRates(user.id, photographerId, dto.rates);
  }

  @ApiBearerAuth()
  @Get('me/inquiries')
  @ApiOperation({ summary: '团队收到的咨询' })
  listInquiries(@CurrentUser() user: AuthUser, @Query('status') status?: string) {
    return this.studios.listInquiries(user.id, status);
  }

  @ApiBearerAuth()
  @Post('me/inquiries/:id/respond')
  @ApiOperation({ summary: '团队接单 / 婉拒' })
  respondInquiry(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: { action: 'accept' | 'decline'; reason?: string },
  ) {
    return this.studios.respondInquiry(user.id, id, body.action, body.reason);
  }

  @ApiBearerAuth()
  @Post('me/inquiries/:id/assign')
  @ApiOperation({ summary: '团队把单派给具体成员' })
  assignInquiry(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: { photographerId: string },
  ) {
    return this.studios.assignInquiry(user.id, id, body.photographerId);
  }

  @Public()
  @Get(':idOrSlug')
  @ApiOperation({ summary: '团队公开主页' })
  detail(@Param('idOrSlug') idOrSlug: string) {
    return this.studios.publicDetail(idOrSlug);
  }
}

@ApiTags('运营后台-团队审核')
@ApiBearerAuth()
@Controller('admin/studios')
export class AdminStudioController {
  constructor(private readonly studios: StudioService) {}

  @Roles('admin')
  @Get()
  @ApiOperation({ summary: '团队列表' })
  list(@Query('status') status?: string) {
    return this.studios.adminList(status);
  }

  @Roles('admin')
  @Get(':id')
  @ApiOperation({ summary: '团队详情（含资质）' })
  detail(@Param('id') id: string) {
    return this.studios.adminDetail(id);
  }

  @Roles('admin')
  @Post(':id/approve')
  @ApiOperation({ summary: '团队审核通过（可定身份）' })
  approve(@Param('id') id: string, @Body() body: { level?: string }) {
    return this.studios.approve(id, '', body?.level);
  }

  @Roles('admin')
  @Post(':id/reject')
  @ApiOperation({ summary: '团队审核驳回' })
  reject(@Param('id') id: string, @Body() dto: RejectStudioDto) {
    return this.studios.reject(id, dto.reason);
  }

  @Roles('admin')
  @Post(':id/level')
  @ApiOperation({ summary: '调整团队身份' })
  setLevel(@Param('id') id: string, @Body() dto: SetStudioLevelDto) {
    return this.studios.setLevel(id, dto.level);
  }

  @Roles('admin')
  @Post(':id/moderate')
  @ApiOperation({ summary: '团队状态干预' })
  moderate(
    @Param('id') id: string,
    @Body() body: { action: 'suspend' | 'resume' | 'hide' | 'unhide' | 'ban' | 'unban' },
  ) {
    return this.studios.moderate(id, body.action);
  }
}

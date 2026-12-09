import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { AuthUser } from '../../common/types/auth-user';
import {
  CreateAppealDto,
  CreateComplaintDto,
  HandleAppealDto,
  HandleComplaintDto,
} from './dto/governance.dto';
import { GovernanceService } from './governance.service';

/** 客户投诉：提交后摄影师侧不可见，由平台裁定 */
@ApiTags('投诉')
@ApiBearerAuth()
@Controller('complaints')
export class ComplaintController {
  constructor(private readonly governance: GovernanceService) {}

  @Post()
  @ApiOperation({ summary: '提交投诉（针对摄影师）' })
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateComplaintDto) {
    return this.governance.createComplaint(user.id, dto);
  }
}

/** 摄影师申诉：对被处置提出异议 */
@ApiTags('申诉')
@ApiBearerAuth()
@Controller('photographers/me/appeals')
export class AppealController {
  constructor(private readonly governance: GovernanceService) {}

  @Post()
  @ApiOperation({ summary: '提交申诉' })
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateAppealDto) {
    return this.governance.createAppeal(user.id, dto);
  }

  @Get()
  @ApiOperation({ summary: '我的申诉记录' })
  list(@CurrentUser() user: AuthUser) {
    return this.governance.listMyAppeals(user.id);
  }
}

@ApiTags('运营后台-投诉')
@ApiBearerAuth()
@Controller('admin/complaints')
export class AdminComplaintController {
  constructor(private readonly governance: GovernanceService) {}

  @Roles('admin')
  @Get()
  @ApiOperation({ summary: '投诉列表' })
  list(@Query('status') status?: string) {
    return this.governance.listComplaints(status);
  }

  @Roles('admin')
  @Post(':id/handle')
  @ApiOperation({ summary: '处理投诉（驳回 / 警告 / 暂停 / 下架 / 封禁）' })
  handle(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: HandleComplaintDto) {
    return this.governance.handleComplaint(user.id, id, dto);
  }
}

@ApiTags('运营后台-申诉')
@ApiBearerAuth()
@Controller('admin/appeals')
export class AdminAppealController {
  constructor(private readonly governance: GovernanceService) {}

  @Roles('admin')
  @Get()
  @ApiOperation({ summary: '申诉列表' })
  list(@Query('status') status?: string) {
    return this.governance.listAppeals(status);
  }

  @Roles('admin')
  @Post(':id/handle')
  @ApiOperation({ summary: '处理申诉（通过则恢复账号状态）' })
  handle(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: HandleAppealDto) {
    return this.governance.handleAppeal(user.id, id, dto);
  }
}

@ApiTags('运营后台-待办')
@ApiBearerAuth()
@Controller('admin/summary')
export class AdminSummaryController {
  constructor(private readonly governance: GovernanceService) {}

  @Roles('admin')
  @Get()
  @ApiOperation({ summary: '待办汇总' })
  summary() {
    return this.governance.pendingSummary();
  }
}

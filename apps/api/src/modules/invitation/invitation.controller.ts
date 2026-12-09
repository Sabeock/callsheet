import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Public } from '../../common/decorators/public.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { CreateInvitationDto } from './dto/invitation.dto';
import { InvitationService } from './invitation.service';

@ApiTags('邀请码')
@Controller('invitations')
export class InvitationController {
  constructor(private readonly invitations: InvitationService) {}

  @Public()
  @Get(':code')
  @ApiOperation({ summary: '校验邀请码（入驻页使用）' })
  check(@Param('code') code: string) {
    return this.invitations.check(code);
  }
}

@ApiTags('运营后台-邀请码')
@ApiBearerAuth()
@Controller('admin/invitations')
export class AdminInvitationController {
  constructor(private readonly invitations: InvitationService) {}

  @Roles('admin')
  @Post()
  @ApiOperation({ summary: '生成邀请码' })
  create(@Body() dto: CreateInvitationDto) {
    return this.invitations.create(dto, '');
  }

  @Roles('admin')
  @Get()
  @ApiOperation({ summary: '邀请码列表' })
  list() {
    return this.invitations.list(1, 50);
  }

  @Roles('admin')
  @Post(':id/revoke')
  @ApiOperation({ summary: '作废邀请码' })
  revoke(@Param('id') id: string) {
    return this.invitations.revoke(id);
  }
}

import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AuthUser } from '../../common/types/auth-user';
import { ConversationService } from './conversation.service';
import { SendMessageDto } from './dto/conversation.dto';

@ApiTags('消息')
@ApiBearerAuth()
@Controller('conversations')
export class ConversationController {
  constructor(private readonly conversations: ConversationService) {}

  @Get()
  @ApiOperation({ summary: '会话列表' })
  list(@CurrentUser() user: AuthUser) {
    return this.conversations.list(user.id);
  }

  @Get('unread-count')
  @ApiOperation({ summary: '未读消息总数' })
  unread(@CurrentUser() user: AuthUser) {
    return this.conversations.unreadCount(user.id);
  }

  @Get(':id/messages')
  @ApiOperation({ summary: '消息列表（游标分页）' })
  messages(@CurrentUser() user: AuthUser, @Param('id') id: string, @Query('cursor') cursor?: string) {
    return this.conversations.messages(user.id, id, cursor);
  }

  @Post(':id/messages')
  @ApiOperation({ summary: '发送文本消息' })
  send(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: SendMessageDto) {
    return this.conversations.send(user.id, id, dto);
  }

  @Post(':id/read')
  @ApiOperation({ summary: '标记已读' })
  read(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.conversations.read(user.id, id);
  }
}

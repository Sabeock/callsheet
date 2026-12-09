import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AuthUser } from '../../common/types/auth-user';
import { CreateInquiryDto, DeclineDto, QuoteDto } from './dto/inquiry.dto';
import { InquiryService } from './inquiry.service';

@ApiTags('咨询')
@ApiBearerAuth()
@Controller('inquiries')
export class InquiryController {
  constructor(private readonly inquiries: InquiryService) {}

  @Post()
  @ApiOperation({ summary: '客户发起咨询' })
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateInquiryDto) {
    return this.inquiries.create(user.id, dto);
  }

  @Get()
  @ApiOperation({ summary: '咨询列表（role=customer|photographer）' })
  list(
    @CurrentUser() user: AuthUser,
    @Query('role') role: 'customer' | 'photographer' = 'customer',
    @Query('status') status?: string,
  ) {
    return this.inquiries.list(user.id, role === 'photographer' ? 'photographer' : 'customer', status);
  }

  @Get(':id')
  @ApiOperation({ summary: '咨询详情' })
  detail(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.inquiries.detail(user.id, id);
  }

  @Post(':id/accept')
  @ApiOperation({ summary: '摄影师接受并报价' })
  accept(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: QuoteDto) {
    return this.inquiries.accept(user.id, id, dto);
  }

  @Post(':id/decline')
  @ApiOperation({ summary: '摄影师婉拒' })
  decline(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: DeclineDto) {
    return this.inquiries.decline(user.id, id, dto);
  }

  @Post(':id/convert')
  @ApiOperation({ summary: '转为服务单' })
  convert(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: { serviceDate?: string },
  ) {
    return this.inquiries.convert(user.id, id, body?.serviceDate);
  }
}

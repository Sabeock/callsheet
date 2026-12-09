import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { AuthUser } from '../../common/types/auth-user';
import { CancelOrderDto, CreateReviewDto, ReplyReviewDto } from './dto/review.dto';
import { ReviewService } from './review.service';

@ApiTags('服务单')
@ApiBearerAuth()
@Controller('service-orders')
export class ServiceOrderController {
  constructor(private readonly reviews: ReviewService) {}

  @Get()
  @ApiOperation({ summary: '我的服务单（role=customer|photographer）' })
  list(@CurrentUser() user: AuthUser, @Query('role') role: 'customer' | 'photographer' = 'customer') {
    return this.reviews.myOrders(user.id, role === 'photographer' ? 'photographer' : 'customer');
  }

  @Post(':id/complete')
  @ApiOperation({ summary: '确认服务完成（完成后才可评价）' })
  complete(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.reviews.completeOrder(user.id, id);
  }

  @Post(':id/cancel')
  @ApiOperation({ summary: '取消服务单' })
  cancel(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: CancelOrderDto) {
    return this.reviews.cancelOrder(user.id, id, dto);
  }
}

@ApiTags('评价')
@ApiBearerAuth()
@Controller('reviews')
export class ReviewController {
  constructor(private readonly reviews: ReviewService) {}

  @Post()
  @ApiOperation({ summary: '评价服务（需已完成的服务单）' })
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateReviewDto) {
    return this.reviews.createReview(user.id, dto);
  }

  @Post(':id/reply')
  @ApiOperation({ summary: '摄影师回复评价' })
  reply(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: ReplyReviewDto) {
    return this.reviews.reply(user.id, id, dto);
  }
}

@ApiTags('评价')
@Controller('photographers')
export class PhotographerReviewController {
  constructor(private readonly reviews: ReviewService) {}

  @Public()
  @Get(':id/reviews')
  @ApiOperation({ summary: '摄影师评价列表' })
  list(@Param('id') id: string, @Query('cursor') cursor?: string) {
    return this.reviews.listByPhotographer(id, cursor);
  }

  @Public()
  @Get(':id/reviews/stats')
  @ApiOperation({ summary: '评分统计与分布' })
  stats(@Param('id') id: string) {
    return this.reviews.stats(id);
  }
}

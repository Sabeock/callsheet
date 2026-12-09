import { Module } from '@nestjs/common';
import { TransactionModule } from '../transaction/transaction.module';
import {
  PhotographerReviewController,
  ReviewController,
  ServiceOrderController,
} from './review.controller';
import { ReviewService } from './review.service';

@Module({
  imports: [TransactionModule],
  controllers: [ServiceOrderController, ReviewController, PhotographerReviewController],
  providers: [ReviewService],
  exports: [ReviewService],
})
export class ReviewModule {}

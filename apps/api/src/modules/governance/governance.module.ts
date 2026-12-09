import { Module } from '@nestjs/common';
import { PhotographerModule } from '../photographer/photographer.module';
import {
  AdminAppealController,
  AdminComplaintController,
  AdminSummaryController,
  AppealController,
  ComplaintController,
} from './governance.controller';
import { GovernanceService } from './governance.service';

@Module({
  imports: [PhotographerModule],
  controllers: [
    ComplaintController,
    AppealController,
    AdminComplaintController,
    AdminAppealController,
    AdminSummaryController,
  ],
  providers: [GovernanceService],
  exports: [GovernanceService],
})
export class GovernanceModule {}

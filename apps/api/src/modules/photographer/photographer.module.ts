import { Module } from '@nestjs/common';
import { InvitationModule } from '../invitation/invitation.module';
import { AdminPhotographerController } from './admin-photographer.controller';
import { PhotographerController } from './photographer.controller';
import { PhotographerService } from './photographer.service';

@Module({
  imports: [InvitationModule],
  controllers: [PhotographerController, AdminPhotographerController],
  providers: [PhotographerService],
  exports: [PhotographerService],
})
export class PhotographerModule {}

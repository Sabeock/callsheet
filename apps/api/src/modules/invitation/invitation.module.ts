import { Module } from '@nestjs/common';
import { AdminInvitationController, InvitationController } from './invitation.controller';
import { InvitationService } from './invitation.service';

@Module({
  controllers: [InvitationController, AdminInvitationController],
  providers: [InvitationService],
  exports: [InvitationService],
})
export class InvitationModule {}

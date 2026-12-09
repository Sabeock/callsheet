import { Module } from '@nestjs/common';
import { AdminStudioController, StudioController } from './studio.controller';
import { StudioService } from './studio.service';

@Module({
  controllers: [StudioController, AdminStudioController],
  providers: [StudioService],
  exports: [StudioService],
})
export class StudioModule {}

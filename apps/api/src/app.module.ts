import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ConfigModule } from '@nestjs/config';
import { JwtAuthGuard } from './common/guards/jwt-auth.guard';
import { RolesGuard } from './common/guards/roles.guard';
import { AdminModule } from './modules/admin/admin.module';
import { AuthModule } from './modules/auth/auth.module';
import { ConversationModule } from './modules/conversation/conversation.module';
import { DiscoveryModule } from './modules/discovery/discovery.module';
import { FavoriteModule } from './modules/favorite/favorite.module';
import { GovernanceModule } from './modules/governance/governance.module';
import { InquiryModule } from './modules/inquiry/inquiry.module';
import { InvitationModule } from './modules/invitation/invitation.module';
import { NotificationModule } from './modules/notification/notification.module';
import { PhotographerModule } from './modules/photographer/photographer.module';
import { PortfolioModule } from './modules/portfolio/portfolio.module';
import { ReviewModule } from './modules/review/review.module';
import { StudioModule } from './modules/studio/studio.module';
import { HealthModule } from './modules/health/health.module';
import { UploadModule } from './modules/upload/upload.module';
import { TransactionModule } from './modules/transaction/transaction.module';
import { PrismaModule } from './prisma/prisma.module';
import { ContentSecurityModule } from './providers/content-security/content-security.module';
import { StorageModule } from './providers/storage/storage.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    StorageModule,
    ContentSecurityModule,
    AuthModule,
    AdminModule,
    InvitationModule,
    PhotographerModule,
    PortfolioModule,
    DiscoveryModule,
    FavoriteModule,
    InquiryModule,
    ConversationModule,
    ReviewModule,
    StudioModule,
    HealthModule,
    UploadModule,
    TransactionModule,
    GovernanceModule,
    NotificationModule,
  ],
  providers: [
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
})
export class AppModule {}

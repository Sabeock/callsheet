import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { AuthProviderRegistry } from '../../providers/auth/auth-provider.registry';
import { DouyinAuthProvider } from '../../providers/auth/douyin-auth.provider';
import { MockAuthProvider } from '../../providers/auth/mock-auth.provider';
import { WechatAuthProvider } from '../../providers/auth/wechat-auth.provider';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';

@Module({
  imports: [
    JwtModule.register({
      global: true,
      secret: process.env.JWT_SECRET ?? 'dev-only-secret-change-me',
      signOptions: { expiresIn: (process.env.JWT_EXPIRES_IN ?? '30d') as unknown as number },
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, AuthProviderRegistry, MockAuthProvider, WechatAuthProvider, DouyinAuthProvider],
  exports: [AuthService],
})
export class AuthModule {}

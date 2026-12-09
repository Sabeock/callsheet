import { Injectable } from '@nestjs/common';
import { AppException } from '../../common/app-exception';
import { AuthProvider } from './auth-provider.interface';
import { DouyinAuthProvider } from './douyin-auth.provider';
import { MockAuthProvider } from './mock-auth.provider';
import { WechatAuthProvider } from './wechat-auth.provider';

@Injectable()
export class AuthProviderRegistry {
  private readonly providers = new Map<string, AuthProvider>();

  constructor(mock: MockAuthProvider, wechat: WechatAuthProvider, douyin: DouyinAuthProvider) {
    this.providers.set(mock.name, mock);
    this.providers.set(wechat.name, wechat);
    this.providers.set(douyin.name, douyin);
  }

  get(name: string): AuthProvider {
    const provider = this.providers.get(name);
    if (!provider) throw AppException.badRequest(`不支持的登录方式：${name}`);
    return provider;
  }

  has(name: string): boolean {
    return this.providers.has(name);
  }
}

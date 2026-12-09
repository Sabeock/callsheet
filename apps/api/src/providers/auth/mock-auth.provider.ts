import { Injectable } from '@nestjs/common';
import { AuthProvider, OAuthIdentity } from './auth-provider.interface';

/**
 * 开发/联调用：把客户端传入的 code 当作稳定身份。
 * 生产环境必须关闭（ALLOW_DEV_LOGIN=false）。
 */
@Injectable()
export class MockAuthProvider implements AuthProvider {
  readonly name = 'mock';

  async code2Session(code: string): Promise<OAuthIdentity> {
    const normalized = code.trim().slice(0, 64) || 'default';
    return { externalId: `mock:${normalized}` };
  }
}

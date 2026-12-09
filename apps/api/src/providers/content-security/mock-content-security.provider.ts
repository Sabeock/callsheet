import { Injectable } from '@nestjs/common';
import { AuditVerdict, ContentSecurityProvider } from './content-security.interface';

/** 开发期实现：直接放行。生产替换为微信/抖音/支付宝实现。 */
@Injectable()
export class MockContentSecurityProvider implements ContentSecurityProvider {
  readonly platform = 'mock';

  async checkText(): Promise<AuditVerdict> {
    return 'pass';
  }

  async checkImage(): Promise<AuditVerdict> {
    return 'pass';
  }
}

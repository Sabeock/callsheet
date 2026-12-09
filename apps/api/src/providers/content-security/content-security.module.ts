import { Global, Module } from '@nestjs/common';
import { CONTENT_SECURITY_PROVIDER } from './content-security.interface';
import { MockContentSecurityProvider } from './mock-content-security.provider';

@Global()
@Module({
  providers: [{ provide: CONTENT_SECURITY_PROVIDER, useClass: MockContentSecurityProvider }],
  exports: [CONTENT_SECURITY_PROVIDER],
})
export class ContentSecurityModule {}

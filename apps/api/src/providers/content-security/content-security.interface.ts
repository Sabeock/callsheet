export type AuditVerdict = 'pass' | 'review' | 'reject';

/**
 * 内容安全适配器。
 * 微信用 msgSecCheck / mediaCheckAsync；抖音、支付宝各有接口。
 * 业务层只认 verdict，换端时只加一个实现。
 */
export interface ContentSecurityProvider {
  readonly platform: string;
  checkText(text: string, scene: string): Promise<AuditVerdict>;
  checkImage(buffer: Buffer, scene: string): Promise<AuditVerdict>;
}

export const CONTENT_SECURITY_PROVIDER = Symbol('CONTENT_SECURITY_PROVIDER');

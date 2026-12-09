export interface OAuthIdentity {
  externalId: string;
  unionId?: string;
  raw?: unknown;
}

/**
 * 登录渠道适配器。
 * 新增渠道（抖音/支付宝/手机号）只需实现此接口并在 Registry 注册，业务代码零改动。
 */
export interface AuthProvider {
  readonly name: string;
  code2Session(code: string): Promise<OAuthIdentity>;
}

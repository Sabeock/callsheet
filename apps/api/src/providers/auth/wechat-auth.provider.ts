import { Injectable } from '@nestjs/common';
import { AppException } from '../../common/app-exception';
import { AuthProvider, OAuthIdentity } from './auth-provider.interface';

@Injectable()
export class WechatAuthProvider implements AuthProvider {
  readonly name = 'wechat';

  async code2Session(code: string): Promise<OAuthIdentity> {
    const appid = process.env.WECHAT_APPID;
    const secret = process.env.WECHAT_SECRET;
    if (!appid || !secret) {
      throw AppException.badRequest('微信登录未配置 AppID，请先使用开发登录');
    }

    const url =
      'https://api.weixin.qq.com/sns/jscode2session' +
      `?appid=${encodeURIComponent(appid)}&secret=${encodeURIComponent(secret)}` +
      `&js_code=${encodeURIComponent(code)}&grant_type=authorization_code`;

    const res = await fetch(url);
    const data = (await res.json()) as { openid?: string; unionid?: string; errcode?: number; errmsg?: string };
    if (!data.openid) {
      throw AppException.badRequest(`微信登录失败：${data.errmsg ?? 'unknown'}`);
    }
    return { externalId: data.openid, unionId: data.unionid, raw: data };
  }
}

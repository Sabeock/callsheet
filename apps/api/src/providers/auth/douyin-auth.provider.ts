import { Injectable } from '@nestjs/common';
import { AppException } from '../../common/app-exception';
import { AuthProvider, OAuthIdentity } from './auth-provider.interface';

/** 抖音小程序登录：tt.login 拿 code -> 服务端换 openid */
@Injectable()
export class DouyinAuthProvider implements AuthProvider {
  readonly name = 'douyin';

  async code2Session(code: string): Promise<OAuthIdentity> {
    const appid = process.env.DOUYIN_APPID;
    const secret = process.env.DOUYIN_SECRET;
    if (!appid || !secret) {
      throw AppException.badRequest('抖音登录尚未配置（DOUYIN_APPID / DOUYIN_SECRET）');
    }

    const res = await fetch('https://developer.toutiao.com/api/apps/v2/jscode2session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ appid, secret, code }),
    });
    const json = (await res.json()) as {
      err_no?: number;
      err_tips?: string;
      data?: { openid?: string; session_key?: string; unionid?: string };
    };

    if (json.err_no !== 0 || !json.data?.openid) {
      throw AppException.badRequest(`抖音登录失败：${json.err_tips ?? 'unknown'}`);
    }
    return { externalId: json.data.openid, unionId: json.data.unionid, raw: json.data };
  }
}

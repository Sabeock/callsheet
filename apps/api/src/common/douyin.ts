/**
 * 抖音主页信息解析。
 *
 * 支持的输入：
 *  - https://www.douyin.com/user/MS4wLjABAAAAxxxxx   完整主页链接（推荐）
 *  - MS4wLjABAAAAxxxxx                                纯 sec_uid
 *  - @somebody / somebody                             抖音号（拿不到 sec_uid）
 *
 * 注意：v.douyin.com 短链需要 HTTP 跳转才能拿到真实地址，这里不做同步请求，
 * 遇到短链会返回 null，提示用户填写完整主页链接。
 */
export interface DouyinProfileInfo {
  secUid?: string;
  uniqueId?: string;
  homepageUrl?: string;
}

const SEC_UID_PATTERN = /MS4wLjABAAAA[A-Za-z0-9_-]{10,}/;

export function parseDouyinProfile(input: string | undefined | null): DouyinProfileInfo | null {
  const text = (input ?? '').trim();
  if (!text) return null;

  // 1) 完整主页链接
  const urlMatch = text.match(/https?:\/\/(?:www\.)?douyin\.com\/user\/([A-Za-z0-9_-]+)/i);
  if (urlMatch) {
    const secUid = urlMatch[1]!;
    return { secUid, homepageUrl: `https://www.douyin.com/user/${secUid}` };
  }

  // 2) 纯 sec_uid
  if (SEC_UID_PATTERN.test(text)) {
    const secUid = text.match(SEC_UID_PATTERN)![0];
    return { secUid, homepageUrl: `https://www.douyin.com/user/${secUid}` };
  }

  // 3) 抖音号（展示用，无法直接生成主页跳转）
  const handle = text.replace(/^@/, '').trim();
  if (/^[A-Za-z0-9_.]{2,32}$/.test(handle)) {
    return { uniqueId: handle };
  }

  return null;
}

/** 抖音 App 内打开个人主页所需的参数（前端用 tt.openAwemeUserProfile） */
export function buildDouyinJumpPayload(secUid?: string | null) {
  if (!secUid) return null;
  return { sec_uid: secUid };
}

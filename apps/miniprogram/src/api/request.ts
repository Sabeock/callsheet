const FALLBACK_BASE = 'http://127.0.0.1:3000/api/v1';

const env = (import.meta as unknown as { env?: Record<string, string> }).env ?? {};

export const BASE_URL = env.VITE_API_BASE || FALLBACK_BASE;

export interface ApiResponse<T> {
  code: number;
  message: string;
  data: T;
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  data?: Record<string, unknown>;
  /** 静默请求：不弹 toast，由调用方处理错误 */
  silent?: boolean;
}

export function clearAuth() {
  uni.removeStorageSync('token');
}

/** 跳登录页；已在登录页时不重复跳 */
export function redirectToLogin() {
  const pages = getCurrentPages();
  const current = pages[pages.length - 1];
  const route = (current as unknown as { route?: string })?.route ?? '';
  if (route.includes('auth/login')) return;
  uni.reLaunch({ url: '/pages/auth/login' });
}

export function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const token = uni.getStorageSync('token') as string | undefined;

  return new Promise<T>((resolve, reject) => {
    uni.request({
      url: `${BASE_URL}${path}`,
      method: options.method ?? 'GET',
      data: options.data,
      header: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      success: (res) => {
        const body = res.data as ApiResponse<T>;
        if (res.statusCode >= 200 && res.statusCode < 300 && body?.code === 0) {
          resolve(body.data);
          return;
        }
        const message = body?.message ?? `请求失败（${res.statusCode}）`;
        if (res.statusCode === 401) {
          clearAuth();
          redirectToLogin();
        }
        if (!options.silent) uni.showToast({ title: message, icon: 'none' });
        reject(new Error(message));
      },
      fail: (err) => {
        if (!options.silent) uni.showToast({ title: '网络异常，请稍后再试', icon: 'none' });
        reject(err);
      },
    });
  });
}

/** 已登录则直接返回；未登录跳登录页并中断当前流程 */
export async function ensureLogin(): Promise<boolean> {
  const token = uni.getStorageSync('token');
  if (token) return true;
  redirectToLogin();
  return false;
}

/**
 * 兼容旧调用点。
 * - 传了 deviceId 且处于开发环境：走 dev-login（演示用）
 * - 否则等同于 ensureLogin（跳登录页）
 */
export async function ensureDevLogin(deviceId?: string): Promise<void> {
  const token = uni.getStorageSync('token');
  if (token) return;

  if (deviceId) {
    const data = await request<{ token: string }>('/auth/dev-login', {
      method: 'POST',
      data: { deviceId },
    });
    uni.setStorageSync('token', data.token);
    return;
  }

  redirectToLogin();
}

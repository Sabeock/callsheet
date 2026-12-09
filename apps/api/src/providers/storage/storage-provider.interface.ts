export interface StorageProvider {
  /** 写入对象，key 使用 / 分隔的相对路径 */
  put(key: string, buffer: Buffer, mime: string): Promise<void>;
  delete(key: string): Promise<void>;
  /** 可访问 URL（生产应返回带签名 URL） */
  url(key: string): string;
}

export const STORAGE_PROVIDER = Symbol('STORAGE_PROVIDER');

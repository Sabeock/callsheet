import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'crypto';

/** 字段级加密（手机号、实名信息）。生产应接 KMS，这里用环境变量密钥。 */
const KEY = createHash('sha256')
  .update(process.env.FIELD_ENCRYPT_KEY ?? process.env.JWT_SECRET ?? 'dev-only-secret-change-me')
  .digest();

export function encryptField(plain: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', KEY, iv);
  const encrypted = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  // 格式：base64(iv[12] + tag[16] + ciphertext)
  return Buffer.concat([iv, tag, encrypted]).toString('base64');
}

export function decryptField(payload: string): string {
  const raw = Buffer.from(payload, 'base64');
  const iv = raw.subarray(0, 12);
  const tag = raw.subarray(12, 28);
  const data = raw.subarray(28);
  const decipher = createDecipheriv('aes-256-gcm', KEY, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
}

/** 用于去重检索的不可逆摘要 */
export function hashField(plain: string): string {
  return createHash('sha256').update(`${plain}:${KEY.toString('hex')}`).digest('hex');
}

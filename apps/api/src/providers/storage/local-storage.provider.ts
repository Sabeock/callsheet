import { Injectable, Logger } from '@nestjs/common';
import { mkdir, unlink, writeFile } from 'fs/promises';
import { dirname, join, resolve } from 'path';
import { StorageProvider } from './storage-provider.interface';

@Injectable()
export class LocalStorageProvider implements StorageProvider {
  private readonly logger = new Logger(LocalStorageProvider.name);
  private readonly baseDir = resolve(process.cwd(), process.env.STORAGE_LOCAL_DIR ?? '../../_dev/uploads');
  private readonly publicBase = (process.env.STORAGE_PUBLIC_BASE ?? 'http://127.0.0.1:3000/static').replace(/\/$/, '');

  async put(key: string, buffer: Buffer): Promise<void> {
    const full = join(this.baseDir, ...key.split('/'));
    await mkdir(dirname(full), { recursive: true });
    await writeFile(full, buffer);
  }

  async delete(key: string): Promise<void> {
    const full = join(this.baseDir, ...key.split('/'));
    await unlink(full).catch(() => this.logger.warn(`delete miss: ${key}`));
  }

  url(key: string): string {
    return `${this.publicBase}/${key}`;
  }
}

import { Inject, Injectable } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { extname } from 'path';
import { AppException } from '../../common/app-exception';
import { PrismaService } from '../../prisma/prisma.service';
import { CONTENT_SECURITY_PROVIDER } from '../../providers/content-security/content-security.interface';
import type { ContentSecurityProvider } from '../../providers/content-security/content-security.interface';
import { STORAGE_PROVIDER } from '../../providers/storage/storage-provider.interface';
import type { StorageProvider } from '../../providers/storage/storage-provider.interface';
import { CreateAlbumDto, UpdateAlbumDto } from './dto/portfolio.dto';

const ALLOWED_MIME = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const MAX_SIZE = 15 * 1024 * 1024;

@Injectable()
export class PortfolioService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(STORAGE_PROVIDER) private readonly storage: StorageProvider,
    @Inject(CONTENT_SECURITY_PROVIDER) private readonly contentSecurity: ContentSecurityProvider,
  ) {}

  async listAlbums(userId: string) {
    const p = await this.requirePhotographer(userId);
    const albums = await this.prisma.portfolioAlbum.findMany({
      where: { photographerId: p.id },
      orderBy: { sort: 'asc' },
      include: { media: { orderBy: { sort: 'asc' } } },
    });
    return albums.map((a) => this.serializeAlbum(a));
  }

  async createAlbum(userId: string, dto: CreateAlbumDto) {
    const p = await this.requirePhotographer(userId);
    const count = await this.prisma.portfolioAlbum.count({ where: { photographerId: p.id } });
    const album = await this.prisma.portfolioAlbum.create({
      data: { photographerId: p.id, title: dto.title, sort: count },
      include: { media: true },
    });
    return this.serializeAlbum(album);
  }

  async updateAlbum(userId: string, albumId: string, dto: UpdateAlbumDto) {
    const album = await this.requireOwnAlbum(userId, albumId);

    if (dto.coverMediaId) {
      const media = await this.prisma.media.findFirst({
        where: { id: dto.coverMediaId, albumId: album.id },
      });
      if (!media) throw AppException.badRequest('封面图不属于该作品集');
    }

    if (dto.status === 'published') {
      const passed = await this.prisma.media.count({
        where: { albumId: album.id, status: 'passed' },
      });
      if (passed === 0) throw AppException.badRequest('作品集至少需要一张审核通过的图片才能发布');
    }

    const updated = await this.prisma.portfolioAlbum.update({
      where: { id: album.id },
      data: { title: dto.title, sort: dto.sort, status: dto.status, coverMediaId: dto.coverMediaId },
      include: { media: { orderBy: { sort: 'asc' } } },
    });
    return this.serializeAlbum(updated);
  }

  async deleteAlbum(userId: string, albumId: string) {
    const album = await this.requireOwnAlbum(userId, albumId);
    await this.prisma.portfolioAlbum.delete({ where: { id: album.id } });
    return { deleted: true };
  }

  /** 上传一张作品：落盘 -> 内容安全 -> 入库 */
  async upload(userId: string, file: Express.Multer.File | undefined, albumId?: string) {
    const p = await this.requirePhotographer(userId);
    if (!file) throw AppException.badRequest('请选择图片');
    if (!ALLOWED_MIME.includes(file.mimetype)) {
      throw AppException.badRequest('仅支持 JPG / PNG / WebP / GIF');
    }
    if (file.size > MAX_SIZE) throw AppException.badRequest('单张图片不能超过 15MB');

    if (albumId) {
      const album = await this.prisma.portfolioAlbum.findFirst({
        where: { id: albumId, photographerId: p.id },
      });
      if (!album) throw AppException.badRequest('作品集不存在');
    }

    const ext = extname(file.originalname || '').toLowerCase() || this.extFromMime(file.mimetype);
    const now = new Date();
    const yyyyMM = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}`;
    const key = `media/${userId}/${yyyyMM}/${randomUUID()}${ext}`;

    await this.storage.put(key, file.buffer, file.mimetype);

    const verdict = await this.contentSecurity.checkImage(file.buffer, 'media_upload');
    const status = verdict === 'pass' ? 'passed' : verdict === 'reject' ? 'rejected' : 'auditing';

    const maxSort = await this.prisma.media.aggregate({
      where: { albumId: albumId ?? null, ownerUserId: userId },
      _max: { sort: true },
    });

    const media = await this.prisma.media.create({
      data: {
        ownerUserId: userId,
        albumId: albumId ?? null,
        type: 'image',
        storageKey: key,
        sizeBytes: file.size,
        mime: file.mimetype,
        status,
        sort: (maxSort._max.sort ?? 0) + 1,
      },
    });

    await this.prisma.contentAuditRecord.create({
      data: {
        platform: this.contentSecurity.platform,
        targetType: 'media',
        targetId: media.id,
        scene: 'media_upload',
        result: verdict,
      },
    });

    // 肖像权声明留痕（合规证据）
    await this.prisma.mediaConsent.create({
      data: { mediaId: media.id, userId, termsVersion: 'v1' },
    });

    return {
      id: media.id,
      url: this.storage.url(media.storageKey),
      status: media.status,
      sort: media.sort,
    };
  }

  async deleteMedia(userId: string, mediaId: string) {
    const media = await this.prisma.media.findUnique({ where: { id: mediaId } });
    if (!media || media.ownerUserId !== userId) throw AppException.notFound('图片不存在');
    await this.storage.delete(media.storageKey);
    await this.prisma.media.delete({ where: { id: mediaId } });
    return { deleted: true };
  }

  // ================= helpers =================

  private async requirePhotographer(userId: string) {
    const p = await this.prisma.photographer.findUnique({ where: { userId } });
    if (!p) throw AppException.forbidden('请先完成摄影师入驻');
    if (p.status !== 'approved') throw AppException.forbidden('入驻审核通过后才能管理作品集');
    return p;
  }

  private async requireOwnAlbum(userId: string, albumId: string) {
    const p = await this.requirePhotographer(userId);
    const album = await this.prisma.portfolioAlbum.findFirst({
      where: { id: albumId, photographerId: p.id },
    });
    if (!album) throw AppException.notFound('作品集不存在');
    return album;
  }

  private serializeAlbum(album: { id: string; title: string; status: string; sort: number; coverMediaId: string | null; media: { id: string; storageKey: string; status: string; sort: number; width: number | null; height: number | null }[] }) {
    const passed = album.media.filter((m) => m.status === 'passed');
    const cover = album.coverMediaId
      ? album.media.find((m) => m.id === album.coverMediaId)
      : passed[0];
    return {
      id: album.id,
      title: album.title,
      status: album.status,
      sort: album.sort,
      coverUrl: cover ? this.storage.url(cover.storageKey) : null,
      mediaCount: passed.length,
      media: album.media.map((m) => ({
        id: m.id,
        url: this.storage.url(m.storageKey),
        status: m.status,
        sort: m.sort,
        width: m.width,
        height: m.height,
      })),
    };
  }

  private extFromMime(mime: string): string {
    const map: Record<string, string> = {
      'image/jpeg': '.jpg',
      'image/png': '.png',
      'image/webp': '.webp',
      'image/gif': '.gif',
    };
    return map[mime] ?? '.jpg';
  }
}

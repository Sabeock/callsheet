import {
  Controller,
  Inject,
  Post,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import { randomUUID } from 'crypto';
import { extname } from 'path';
import { AppException } from '../../common/app-exception';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AuthUser } from '../../common/types/auth-user';
import { CONTENT_SECURITY_PROVIDER } from '../../providers/content-security/content-security.interface';
import type { ContentSecurityProvider } from '../../providers/content-security/content-security.interface';
import { STORAGE_PROVIDER } from '../../providers/storage/storage-provider.interface';
import type { StorageProvider } from '../../providers/storage/storage-provider.interface';

const ALLOWED_MIME = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_SIZE = 10 * 1024 * 1024;

/** 通用图片上传：LOGO、封面、营业执照等非作品类图片 */
@ApiTags('上传')
@ApiBearerAuth()
@Controller('uploads')
export class UploadController {
  constructor(
    @Inject(STORAGE_PROVIDER) private readonly storage: StorageProvider,
    @Inject(CONTENT_SECURITY_PROVIDER) private readonly contentSecurity: ContentSecurityProvider,
  ) {}

  @Post('image')
  @UseInterceptors(FileInterceptor('file'))
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: { file: { type: 'string', format: 'binary' } },
    },
  })
  @ApiOperation({ summary: '上传单张图片（通用）' })
  async uploadImage(@CurrentUser() user: AuthUser, @UploadedFile() file: Express.Multer.File) {
    if (!file) throw AppException.badRequest('请选择图片');
    if (!ALLOWED_MIME.includes(file.mimetype)) {
      throw AppException.badRequest('仅支持 JPG / PNG / WebP');
    }
    if (file.size > MAX_SIZE) throw AppException.badRequest('单张图片不能超过 10MB');

    const verdict = await this.contentSecurity.checkImage(file.buffer, 'general_upload');
    if (verdict === 'reject') throw AppException.badRequest('图片未通过内容审核');

    const ext = extname(file.originalname || '').toLowerCase() || '.jpg';
    const now = new Date();
    const yyyyMM = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}`;
    const key = `uploads/${user.id}/${yyyyMM}/${randomUUID()}${ext}`;

    await this.storage.put(key, file.buffer, file.mimetype);
    return { url: this.storage.url(key), key };
  }
}

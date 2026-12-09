import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AuthUser } from '../../common/types/auth-user';
import { CreateAlbumDto, UpdateAlbumDto, UploadMediaDto } from './dto/portfolio.dto';
import { PortfolioService } from './portfolio.service';

@ApiTags('作品集')
@ApiBearerAuth()
@Controller('portfolio')
export class PortfolioController {
  constructor(private readonly portfolio: PortfolioService) {}

  @Get('albums')
  @ApiOperation({ summary: '我的作品集（摄影师）' })
  listAlbums(@CurrentUser() user: AuthUser) {
    return this.portfolio.listAlbums(user.id);
  }

  @Post('albums')
  @ApiOperation({ summary: '新建作品集' })
  createAlbum(@CurrentUser() user: AuthUser, @Body() dto: CreateAlbumDto) {
    return this.portfolio.createAlbum(user.id, dto);
  }

  @Patch('albums/:id')
  @ApiOperation({ summary: '编辑作品集 / 发布 / 下架' })
  updateAlbum(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: UpdateAlbumDto) {
    return this.portfolio.updateAlbum(user.id, id, dto);
  }

  @Delete('albums/:id')
  @ApiOperation({ summary: '删除作品集' })
  deleteAlbum(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.portfolio.deleteAlbum(user.id, id);
  }

  @Post('media')
  @UseInterceptors(FileInterceptor('file'))
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: { type: 'string', format: 'binary' },
        albumId: { type: 'string' },
      },
    },
  })
  @ApiOperation({ summary: '上传作品图片' })
  upload(
    @CurrentUser() user: AuthUser,
    @UploadedFile() file: Express.Multer.File,
    @Body() dto: UploadMediaDto,
  ) {
    return this.portfolio.upload(user.id, file, dto.albumId);
  }

  @Delete('media/:id')
  @ApiOperation({ summary: '删除作品图片' })
  deleteMedia(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.portfolio.deleteMedia(user.id, id);
  }
}

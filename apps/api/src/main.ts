import 'dotenv/config';
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { resolve } from 'path';
import { AppModule } from './app.module';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { ResponseInterceptor } from './common/interceptors/response.interceptor';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  const prefix = process.env.API_PREFIX ?? '/api/v1';
  app.setGlobalPrefix(prefix);
  app.enableCors({ origin: true, credentials: true });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  );
  app.useGlobalFilters(new AllExceptionsFilter());
  app.useGlobalInterceptors(new ResponseInterceptor());

  // 本地开发：把上传目录以静态资源暴露（生产换对象存储 + CDN）
  const storageDir = resolve(process.cwd(), process.env.STORAGE_LOCAL_DIR ?? '../../_dev/uploads');
  app.useStaticAssets(storageDir, { prefix: '/static/' });

  const config = new DocumentBuilder()
    .setTitle('光影集 API')
    .setDescription('摄影师入驻 / 作品集 / 发现 / 收藏 / 咨询 / 评价')
    .setVersion('1.0')
    .addBearerAuth()
    .build();
  SwaggerModule.setup('/api/docs', app, SwaggerModule.createDocument(app, config), {
    swaggerOptions: { persistAuthorization: true },
  });

  const port = Number(process.env.API_PORT ?? 3000);
  await app.listen(port);
  // eslint-disable-next-line no-console
  console.log(`\n  API      http://127.0.0.1:${port}${prefix}`);
  // eslint-disable-next-line no-console
  console.log(`  Swagger  http://127.0.0.1:${port}/api/docs`);
  // eslint-disable-next-line no-console
  console.log(`  Static   http://127.0.0.1:${port}/static/\n`);
}

bootstrap();

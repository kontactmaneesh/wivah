import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { trustedProxyHops } from './security/trusted-proxy';
import { validateHostedEnvironment } from './security/hosted-environment';

async function bootstrap() {
  validateHostedEnvironment(process.env);
  const app = await NestFactory.create(AppModule, { rawBody: true });

  app.getHttpAdapter().getInstance().set(
    'trust proxy',
    trustedProxyHops(process.env.NODE_ENV, process.env.TRUST_PROXY_HOPS),
  );

  app.setGlobalPrefix('api/v1');
  app.enableCors({
    origin: process.env.WEB_ORIGIN ?? 'http://127.0.0.1:5173',
    credentials: true,
    exposedHeaders: ['Retry-After'],
  });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
    }),
  );

  await app.listen(process.env.PORT ?? 3000);
}

void bootstrap();

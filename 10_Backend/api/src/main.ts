import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Logger } from 'nestjs-pino';
import helmet from 'helmet';
import { join } from 'path';
import { AppModule } from './app.module';
import { GlobalExceptionFilter } from './common/filters/global-exception.filter';
import { AppConfigService } from './config/app-config.service';
import { setupSwagger } from './config/swagger.config';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    bufferLogs: true,
  });

  // -- Structured logging (nestjs-pino) -------------------------------------
  const logger = app.get(Logger);
  app.useLogger(logger);

  const config = app.get(AppConfigService);

  // -- Security headers ------------------------------------------------------
  app.use(helmet());

  // -- CORS (from environment) ------------------------------------------------
  const corsOrigin = config.corsOrigin;
  app.enableCors({
    origin:
      corsOrigin === '*' ? true : corsOrigin.split(',').map((o) => o.trim()),
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-Id'],
    credentials: true,
  });

  // -- Global validation -------------------------------------------------------
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  // -- Global exception filter -------------------------------------------------
  app.useGlobalFilters(new GlobalExceptionFilter());

  // -- Static assets (PKG-0007: uploaded avatars) -------------------------------
  app.useStaticAssets(join(process.cwd(), 'uploads'), { prefix: '/uploads/' });

  // -- Swagger (src/config/swagger.config.ts) -----------------------------------
  setupSwagger(app, app.get(ConfigService));

  // -- Start ---------------------------------------------------------------------
  await app.listen(config.port, config.host);
  logger.log(`Environment: ${config.nodeEnv}`);
  logger.log(`Version: ${config.version}`);
  logger.log(`Log level: ${config.logLevel}`);
  logger.log(`CORS origin: ${corsOrigin}`);
  logger.log(`Application running on http://${config.host}:${config.port}`);
  logger.log(`Health check: http://${config.host}:${config.port}/health`);
  logger.log(`Swagger docs: http://${config.host}:${config.port}/api/docs`);

  // -- Graceful shutdown -----------------------------------------------------------
  process.on('SIGTERM', () => {
    logger.log('SIGTERM received -- shutting down gracefully...');
    void app.close().then(() => process.exit(0));
  });

  process.on('SIGINT', () => {
    logger.log('SIGINT received -- shutting down gracefully...');
    void app.close().then(() => process.exit(0));
  });
}

void bootstrap();

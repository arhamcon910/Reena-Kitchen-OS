import { INestApplication } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { ConfigService } from '@nestjs/config';

/**
 * Swagger/OpenAPI setup, extracted from main.ts (PKG-0004).
 * Adds title, description, version, a Bearer Auth placeholder, and tags.
 */
export function setupSwagger(
  app: INestApplication,
  configService: ConfigService,
): void {
  const version = configService.get<string>('app.version', '1.0.0');

  const swaggerConfig = new DocumentBuilder()
    .setTitle('REENA API')
    .setDescription(
      'REENA AI Household Operating System � Backend API\n\n' +
        'Sprint S001 � PKG-0004 � Configuration & Observability',
    )
    .setVersion(version)
    .addBearerAuth(
      { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
      'JWT',
    )
    .addTag('Health', 'Liveness, readiness, and general health checks')
    .addTag('Auth', 'Authentication endpoints')
    .addTag('Users', 'User profile management')
    .build();

  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('api/docs', app, document, {
    swaggerOptions: { persistAuthorization: true },
  });
}

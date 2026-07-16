import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaModule } from './prisma/prisma.module';
import { HealthModule } from './modules/health/health.module';
import { CommonModule } from './common/common.module';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { OrganizationsModule } from './organizations/organizations.module';
import { envValidationSchema } from './config/env.validation';
import configuration from './config/configuration';
import { RequestIdMiddleware } from './common/middleware/request-id.middleware';
import { TenantMiddleware } from './organizations/middleware/tenant.middleware';

@Module({
  imports: [
    // Config � global, reads from .env, validated with Joi at startup.
    // `load` registers the typed app/database/logging config namespaces
    // (PKG-0004) alongside the existing flat env access.
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
      load: configuration,
      validationSchema: envValidationSchema,
      validationOptions: {
        allowUnknown: true,
        abortEarly: false,
      },
    }),
    // Database
    PrismaModule,
    // Feature modules
    HealthModule, // src/modules/health (PKG-0004) � replaces the old src/health module
    CommonModule,
    AuthModule,
    UsersModule,
    OrganizationsModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(RequestIdMiddleware).forRoutes('*');
    // Resolves req.organization/req.organizationId for any route that
    // supplies an :organizationId param or X-Organization-Id header.
    // Enforcement (membership, org status) is TenantGuard's job, applied
    // per-route in OrganizationsController.
    consumer.apply(TenantMiddleware).forRoutes('*');
  }
}

import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiOkResponse,
  ApiServiceUnavailableResponse,
} from '@nestjs/swagger';
import { AppConfigService } from '../../config/app-config.service';
import { PrismaService } from '../../prisma/prisma.service';

interface HealthPayload {
  status: string;
  uptime: number;
  environment: string;
  timestamp: string;
  version: string;
}

/**
 * Health module (PKG-0004).
 *
 * GET /health        � general status snapshot
 * GET /health/live   � liveness: is the process up? (no dependency checks)
 * GET /health/ready  � readiness: can the app serve traffic? (checks DB)
 *
 * Note: an older, simpler /health endpoint exists at src/health/ (PKG-0002/3).
 * This module replaces it in app.module.ts; the old module is left in place,
 * unused, per "do not delete existing modules" � see README TODOs.
 *
 * The readiness check calls PrismaService.$queryRaw. That client is typed as
 * `any` in this project (see the pre-existing lint errors in
 * prisma.service.ts) � PKG-0004 does not modify Prisma, so the single
 * unsafe-call warning at that line is suppressed with a scoped disable
 * comment rather than worked around.
 */
@ApiTags('Health')
@Controller('health')
export class HealthController {
  constructor(
    private readonly config: AppConfigService,
    private readonly prisma: PrismaService,
  ) {}

  private snapshot(status: string): HealthPayload {
    return {
      status,
      uptime: process.uptime(),
      environment: this.config.nodeEnv,
      timestamp: new Date().toISOString(),
      version: this.config.version,
    };
  }

  @Get()
  @ApiOperation({ summary: 'General health snapshot' })
  @ApiOkResponse({ description: 'Service status snapshot' })
  health(): HealthPayload {
    return this.snapshot('ok');
  }

  @Get('live')
  @ApiOperation({ summary: 'Liveness probe � is the process running?' })
  @ApiOkResponse({ description: 'Process is alive' })
  live(): HealthPayload {
    return this.snapshot('ok');
  }

  @Get('ready')
  @ApiOperation({ summary: 'Readiness probe � can the app serve traffic?' })
  @ApiOkResponse({ description: 'Service is ready (database reachable)' })
  @ApiServiceUnavailableResponse({ description: 'Database is unreachable' })
  async ready(): Promise<HealthPayload> {
    try {
      // eslint-disable-next-line @typescript-eslint/no-unsafe-call
      await this.prisma.$queryRaw<unknown[]>`SELECT 1`;
      return this.snapshot('ok');
    } catch {
      throw new ServiceUnavailableException({
        ...this.snapshot('error'),
        message: 'Database is unreachable',
      });
    }
  }
}

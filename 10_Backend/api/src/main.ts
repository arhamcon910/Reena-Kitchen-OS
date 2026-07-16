import { NestFactory } from "@nestjs/core";
import { ValidationPipe, Logger } from "@nestjs/common";
import { SwaggerModule, DocumentBuilder } from "@nestjs/swagger";
import { ConfigService } from "@nestjs/config";
import helmet from "helmet";
import { AppModule } from "./app.module";
import { GlobalExceptionFilter } from "./common/filters/global-exception.filter";

async function bootstrap() {
  const logger = new Logger("Bootstrap");
  const app = await NestFactory.create(AppModule);

  const configService = app.get(ConfigService);
  const port = configService.get<number>("PORT", 3000);
  const nodeEnv = configService.get<string>("NODE_ENV", "development");

  // -- Security headers ----------------------------------------------------
  app.use(helmet());

  // -- CORS (from environment) ---------------------------------------------
  const corsOrigin = configService.get<string>("CORS_ORIGIN", "*");
  app.enableCors({
    origin: corsOrigin === "*" ? true : corsOrigin.split(",").map((o) => o.trim()),
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "X-Request-Id"],
    credentials: true,
  });

  // -- Global validation ----------------------------------------------------
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  // -- Global exception filter ---------------------------------------------
  app.useGlobalFilters(new GlobalExceptionFilter());

  // -- Swagger --------------------------------------------------------------
  const swaggerConfig = new DocumentBuilder()
    .setTitle("REENA API")
    .setDescription(
      "REENA AI Household Operating System — Backend API\n\n" +
        "Sprint S001 · PKG-0003 · Security Foundation",
    )
    .setVersion("1.0.0")
    .addBearerAuth(
      { type: "http", scheme: "bearer", bearerFormat: "JWT" },
      "JWT",
    )
    .build();

  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup("api/docs", app, document, {
    swaggerOptions: { persistAuthorization: true },
  });

  // -- Start ----------------------------------------------------------------
  await app.listen(port);
  logger.log(`Environment: ${nodeEnv}`);
  logger.log(`CORS origin: ${corsOrigin}`);
  logger.log(`Application running on http://localhost:${port}`);
  logger.log(`Health check: http://localhost:${port}/health`);
  logger.log(`Swagger docs: http://localhost:${port}/api/docs`);

  // -- Graceful shutdown ----------------------------------------------------
  process.on("SIGTERM", async () => {
    logger.log("SIGTERM received — shutting down gracefully...");
    await app.close();
    process.exit(0);
  });

  process.on("SIGINT", async () => {
    logger.log("SIGINT received — shutting down gracefully...");
    await app.close();
    process.exit(0);
  });
}

bootstrap();

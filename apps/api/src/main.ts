import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  // Lets PrismaService close the pool on SIGTERM/SIGINT instead of losing it.
  app.enableShutdownHooks();
  await app.listen(process.env.PORT ?? process.env.API_PORT ?? 3003);
}
await bootstrap();

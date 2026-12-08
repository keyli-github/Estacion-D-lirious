import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import helmet from 'helmet';
import { AppModule } from './app';
import { Shop } from './shop';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.use(helmet());
  app.enableCors({ origin: process.env.FRONTEND_URL || 'http://localhost:3000', methods: ['GET','POST','PUT','PATCH','DELETE'], allowedHeaders: ['Content-Type','Authorization'] });
  const host=app.get(Shop).demo?'127.0.0.1':'0.0.0.0';
  await app.listen(Number(process.env.PORT || 4000), host);
}
void bootstrap();

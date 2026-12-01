import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { setupSwagger } from './swagger';

async function bootstrap() {
  // rawBody: SePay webhook signatures are computed over the exact request bytes.
  const app = await NestFactory.create(AppModule, { rawBody: true });
  configureApp(app);
  setupSwagger(app);
  const port = Number(process.env.PORT ?? 4000);
  await app.listen(port, '0.0.0.0');
  console.log(`CoffeePOS API listening on :${port}`);
}

export function configureApp(app: import('@nestjs/common').INestApplication) {
  // Security headers (CSP, HSTS, X-Frame-Options, nosniff, Referrer-Policy...).
  // Swagger UI loads its own bundled assets from 'self', so the default CSP works.
  app.use(helmet());
  app.setGlobalPrefix('api');
  app.enableCors({ origin: process.env.CORS_ORIGIN?.split(',') ?? true });
  app.useGlobalPipes(
    new ValidationPipe({
      // whitelist: bỏ mọi field lạ (vd. "price" do trình duyệt gửi lên) - chặn lỗi B3
      whitelist: true,
      transform: true,
    }),
  );
}

if (require.main === module) {
  void bootstrap();
}

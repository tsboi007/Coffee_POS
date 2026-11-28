import { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

/** Swagger UI tại /api/docs, OpenAPI JSON tại /api/docs-json. Tắt bằng SWAGGER_ENABLED=false. */
export function setupSwagger(app: INestApplication) {
  if (process.env.SWAGGER_ENABLED === 'false') return;

  const config = new DocumentBuilder()
    .setTitle('CoffeePOS API')
    .setDescription(
      'API bán hàng quán cà phê. Đăng nhập ở POST /api/auth/login, copy accessToken vào nút Authorize.\n\n' +
        'Luật: giá lấy từ bảng products (client không gửi giá), size L +6.000đ, mỗi món 1–50 ly, đơn ≥ 1 món.',
    )
    .setVersion('1.0.0')
    .addBearerAuth()
    .addApiKey({ type: 'apiKey', in: 'header', name: 'x-partner-key' }, 'partner-key')
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api/docs', app, document, {
    jsonDocumentUrl: 'api/docs-json',
    swaggerOptions: { persistAuthorization: true },
  });
}

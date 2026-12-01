import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { ThrottlerModule } from '@nestjs/throttler';
import { AUTH_TTL_SECONDS } from './auth/auth-cookie';
import { AuthGuard } from './auth/auth.guard';
import { jwtSecret } from './auth/jwt-secret';
import { LOGIN_RATE_TTL_MS, loginRateLimit } from './auth/login-throttler.guard';
import { AuthModule } from './auth/auth.module';
import { RolesGuard } from './auth/roles.guard';
import { HealthController } from './health/health.controller';
import { IntegrationsModule } from './integrations/integrations.module';
import { OrdersModule } from './orders/orders.module';
import { PaymentsModule } from './payments/payments.module';
import { PrismaModule } from './prisma/prisma.module';
import { ProductsModule } from './products/products.module';

@Module({
  imports: [
    JwtModule.registerAsync({
      global: true,
      // Factory runs at bootstrap: production refuses to start without a strong secret.
      useFactory: () => ({ secret: jwtSecret(), signOptions: { expiresIn: AUTH_TTL_SECONDS } }),
    }),
    ThrottlerModule.forRootAsync({
      // Only applied where LoginThrottlerGuard is used (POST /auth/login).
      useFactory: () => [{ ttl: LOGIN_RATE_TTL_MS, limit: loginRateLimit() }],
    }),
    PrismaModule,
    AuthModule,
    ProductsModule,
    OrdersModule,
    IntegrationsModule,
    PaymentsModule,
  ],
  controllers: [HealthController],
  providers: [
    // Mọi route mặc định yêu cầu đăng nhập (chặn lỗi B1). Route công khai đánh dấu @Public().
    { provide: APP_GUARD, useClass: AuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
})
export class AppModule {}

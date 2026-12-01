import {
  CanActivate,
  ExecutionContext,
  Injectable,
  Logger,
  RawBodyRequest,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';
import { verifySepaySignature } from './sepay-signature';

/**
 * Authenticates SePay webhooks (HMAC-SHA256 mode) before the body is validated or processed.
 * Requires the app to be created with `rawBody: true` so the signature covers the exact bytes sent.
 */
@Injectable()
export class SepaySignatureGuard implements CanActivate {
  private readonly logger = new Logger(SepaySignatureGuard.name);

  canActivate(ctx: ExecutionContext): boolean {
    const secret = process.env.SEPAY_WEBHOOK_SECRET;
    if (!secret) {
      this.logger.error('SEPAY_WEBHOOK_SECRET is not configured; rejecting SePay webhook');
      // 503 so SePay retries once the secret is set.
      throw new ServiceUnavailableException('Webhook chưa được cấu hình');
    }

    const req = ctx.switchToHttp().getRequest<RawBodyRequest<Request>>();
    const header = (name: string) => {
      const v = req.headers[name];
      return Array.isArray(v) ? v[0] : v;
    };
    const check = verifySepaySignature({
      secret,
      rawBody: req.rawBody,
      signature: header('x-sepay-signature'),
      timestamp: header('x-sepay-timestamp'),
    });
    if (!check.ok) {
      this.logger.warn(`Rejected SePay webhook: ${check.reason}`);
      throw new UnauthorizedException('Chữ ký webhook không hợp lệ');
    }
    return true;
  }
}

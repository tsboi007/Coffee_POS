import { Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';

/**
 * Brute-force protection for POST /auth/login.
 * Tracks attempts per username (not per IP): behind Vercel + Render the client IP comes
 * from X-Forwarded-For, which an attacker can spoof by calling the backend directly.
 */
@Injectable()
export class LoginThrottlerGuard extends ThrottlerGuard {
  protected async getTracker(req: Record<string, unknown>): Promise<string> {
    const body = req.body as { username?: unknown } | undefined;
    const username = typeof body?.username === 'string' ? body.username.trim().toLowerCase() : '';
    return username ? `login:${username}` : `login-ip:${String(req.ip ?? 'unknown')}`;
  }
}

/** Max login attempts per username per window; overridable via env for tests / E2E. */
export const LOGIN_RATE_TTL_MS = 60_000;
export function loginRateLimit(): number {
  const n = Number(process.env.LOGIN_RATE_LIMIT);
  return Number.isInteger(n) && n > 0 ? n : 5;
}

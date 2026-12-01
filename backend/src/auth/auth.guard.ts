import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { AUTH_COOKIE, readCookie } from './auth-cookie';
import { AuthUser, IS_PUBLIC_KEY } from './decorators';

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly jwt: JwtService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      ctx.getHandler(),
      ctx.getClass(),
    ]);
    if (isPublic) return true;

    const req = ctx.switchToHttp().getRequest();
    // Web app: httpOnly cookie. API clients (Swagger, partners, tests): Bearer header.
    const [type, bearer] = (req.headers.authorization ?? '').split(' ');
    const token = type === 'Bearer' && bearer ? bearer : readCookie(req.headers.cookie, AUTH_COOKIE);
    if (!token) {
      throw new UnauthorizedException('Bạn cần đăng nhập');
    }
    try {
      req.user = await this.jwt.verifyAsync<AuthUser>(token);
    } catch {
      throw new UnauthorizedException('Phiên đăng nhập không hợp lệ hoặc đã hết hạn');
    }
    return true;
  }
}

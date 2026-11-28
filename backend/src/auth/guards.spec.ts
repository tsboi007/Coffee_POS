import { ExecutionContext, ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { AuthGuard } from './auth.guard';
import { IS_PUBLIC_KEY, ROLES_KEY } from './decorators';
import { RolesGuard } from './roles.guard';

function ctx(req: Record<string, unknown>): ExecutionContext {
  return {
    getHandler: () => () => undefined,
    getClass: () => class {},
    switchToHttp: () => ({ getRequest: () => req }),
  } as unknown as ExecutionContext;
}

function reflectorWith(meta: Record<string, unknown>): Reflector {
  return { getAllAndOverride: (key: string) => meta[key] } as unknown as Reflector;
}

describe('AuthGuard', () => {
  const jwt = new JwtService({ secret: 'unit-secret' });

  it('cho qua route @Public() mà không cần token', async () => {
    const guard = new AuthGuard(jwt, reflectorWith({ [IS_PUBLIC_KEY]: true }));
    await expect(guard.canActivate(ctx({ headers: {} }))).resolves.toBe(true);
  });

  it.each([
    ['không có header', {}],
    ['sai kiểu Basic', { authorization: 'Basic abc' }],
    ['Bearer rỗng', { authorization: 'Bearer ' }],
    ['token rác', { authorization: 'Bearer abc.def.ghi' }],
  ])('chặn khi %s', async (_label, headers) => {
    const guard = new AuthGuard(jwt, reflectorWith({}));
    await expect(guard.canActivate(ctx({ headers }))).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('chặn token ký bằng secret khác', async () => {
    const other = await new JwtService({ secret: 'other' }).signAsync({ sub: 1 });
    const guard = new AuthGuard(jwt, reflectorWith({}));
    await expect(guard.canActivate(ctx({ headers: { authorization: `Bearer ${other}` } }))).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('chặn token hết hạn', async () => {
    const expired = await jwt.signAsync({ sub: 1 }, { expiresIn: -10 });
    const guard = new AuthGuard(jwt, reflectorWith({}));
    await expect(guard.canActivate(ctx({ headers: { authorization: `Bearer ${expired}` } }))).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('gắn user vào request khi token hợp lệ', async () => {
    const token = await jwt.signAsync({ sub: 7, role: 'CASHIER' });
    const req: Record<string, unknown> = { headers: { authorization: `Bearer ${token}` } };
    await new AuthGuard(jwt, reflectorWith({})).canActivate(ctx(req));
    expect(req.user).toMatchObject({ sub: 7, role: 'CASHIER' });
  });
});

describe('RolesGuard', () => {
  it('cho qua khi route không yêu cầu vai', () => {
    expect(new RolesGuard(reflectorWith({})).canActivate(ctx({ user: { role: 'BARISTA' } }))).toBe(true);
  });

  it('cho qua khi vai nằm trong danh sách', () => {
    const guard = new RolesGuard(reflectorWith({ [ROLES_KEY]: ['CASHIER', 'ADMIN'] }));
    expect(guard.canActivate(ctx({ user: { role: 'ADMIN' } }))).toBe(true);
  });

  it('chặn khi vai không nằm trong danh sách', () => {
    const guard = new RolesGuard(reflectorWith({ [ROLES_KEY]: ['ADMIN'] }));
    expect(() => guard.canActivate(ctx({ user: { role: 'CASHIER' } }))).toThrow(ForbiddenException);
  });

  it('chặn khi không có user', () => {
    const guard = new RolesGuard(reflectorWith({ [ROLES_KEY]: ['ADMIN'] }));
    expect(() => guard.canActivate(ctx({}))).toThrow(ForbiddenException);
  });
});

import { ApiBearerAuth, ApiTags, ApiTooManyRequestsResponse } from '@nestjs/swagger';
import { Body, Controller, Get, HttpCode, Post, Res, UseGuards } from '@nestjs/common';
import { IsNotEmpty, IsString } from 'class-validator';
import type { Response } from 'express';
import { AUTH_COOKIE, authCookieOptions } from './auth-cookie';
import { AuthService } from './auth.service';
import { AuthUser, CurrentUser, Public } from './decorators';
import { LoginThrottlerGuard } from './login-throttler.guard';

class LoginDto {
  @IsString()
  @IsNotEmpty()
  username: string;

  @IsString()
  @IsNotEmpty()
  password: string;
}

@ApiTags('Auth')
@ApiBearerAuth()
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  /**
   * Sets the JWT as an httpOnly cookie for the web app. The token is also returned in the
   * body for API clients (Swagger, partners); the web app must not store it.
   */
  @Public()
  @UseGuards(LoginThrottlerGuard)
  @ApiTooManyRequestsResponse({ description: 'Quá nhiều lần đăng nhập sai, thử lại sau 1 phút' })
  @Post('login')
  @HttpCode(200)
  async login(@Body() dto: LoginDto, @Res({ passthrough: true }) res: Response) {
    const result = await this.auth.login(dto.username, dto.password);
    res.cookie(AUTH_COOKIE, result.accessToken, authCookieOptions());
    return result;
  }

  @Public()
  @Post('logout')
  @HttpCode(204)
  logout(@Res({ passthrough: true }) res: Response) {
    const { maxAge: _maxAge, ...options } = authCookieOptions();
    res.clearCookie(AUTH_COOKIE, options);
  }

  @Get('me')
  me(@CurrentUser() user: AuthUser) {
    return user;
  }
}

import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service';
import { AuthUser } from './decorators';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  async login(username: string, password: string) {
    const user = await this.prisma.user.findUnique({ where: { username } });
    // Cùng một thông báo cho sai tên và sai mật khẩu
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      throw new UnauthorizedException('Sai tên đăng nhập hoặc mật khẩu');
    }
    const payload: AuthUser = {
      sub: user.id,
      username: user.username,
      fullName: user.fullName,
      role: user.role,
      counter: user.counter,
    };
    return { accessToken: await this.jwt.signAsync(payload), user: payload };
  }
}

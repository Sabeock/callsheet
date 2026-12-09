import { Injectable } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { AppException } from '../../common/app-exception';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthService } from '../auth/auth.service';
import { AdminLoginDto } from './dto/admin-login.dto';

@Injectable()
export class AdminAuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auth: AuthService,
  ) {}

  async login(dto: AdminLoginDto) {
    const admin = await this.prisma.adminUser.findUnique({ where: { username: dto.username } });
    if (!admin || admin.status !== 'active') {
      throw AppException.unauthorized('用户名或密码错误');
    }
    const ok = await bcrypt.compare(dto.password, admin.passwordHash);
    if (!ok) throw AppException.unauthorized('用户名或密码错误');

    await this.prisma.adminUser.update({
      where: { id: admin.id },
      data: { lastLoginAt: new Date() },
    });

    return {
      token: await this.auth.signAdmin(admin.id, admin.role),
      admin: { id: admin.id, username: admin.username, name: admin.name, role: admin.role },
    };
  }

  async me(adminId: string) {
    const admin = await this.prisma.adminUser.findUnique({ where: { id: adminId } });
    if (!admin) throw AppException.unauthorized();
    return { id: admin.id, username: admin.username, name: admin.name, role: admin.role };
  }

  static hashPassword(plain: string): string {
    return bcrypt.hashSync(plain, 10);
  }
}

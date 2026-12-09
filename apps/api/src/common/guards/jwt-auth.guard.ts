import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../../prisma/prisma.service';
import { AppException } from '../app-exception';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import { AuthUser } from '../types/auth-user';

interface JwtPayload {
  sub: string;
  kind: 'user' | 'admin';
  role?: string;
}

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest();
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    const token = this.extractToken(req);
    if (!token) {
      if (isPublic) return true;
      throw AppException.unauthorized();
    }

    try {
      const payload = await this.jwt.verifyAsync<JwtPayload>(token);
      req.user = await this.buildUser(payload);
      return true;
    } catch (err) {
      if (isPublic) return true;
      if (err instanceof AppException) throw err;
      throw AppException.unauthorized('登录已过期，请重新登录');
    }
  }

  private extractToken(req: { headers: Record<string, string | undefined> }): string | null {
    const auth = req.headers.authorization;
    if (auth?.startsWith('Bearer ')) return auth.slice(7).trim();
    return null;
  }

  private async buildUser(payload: JwtPayload): Promise<AuthUser> {
    if (payload.kind === 'admin') {
      return { id: payload.sub, kind: 'admin', roles: ['admin'], adminRole: payload.role };
    }

    const user = await this.prisma.user.findFirst({
      where: { id: payload.sub, deletedAt: null, status: 'active' },
      include: {
        roles: true,
        photographer: { select: { id: true, status: true } },
      },
    });
    if (!user) throw AppException.unauthorized('账号不存在或已注销');

    return {
      id: user.id,
      kind: 'user',
      roles: user.roles.map((r) => r.role),
      photographerId: user.photographer?.id,
      photographerStatus: user.photographer?.status,
    };
  }
}

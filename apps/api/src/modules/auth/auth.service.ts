import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { randomInt } from 'crypto';
import { AppException } from '../../common/app-exception';
import { encryptField, hashField } from '../../common/crypto';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthProviderRegistry } from '../../providers/auth/auth-provider.registry';
import { DevLoginDto, LoginDto, SmsLoginDto } from './dto/login.dto';

interface SmsEntry {
  code: string;
  expiresAt: number;
  sentAt: number;
  attempts: number;
}

const SMS_TTL_MS = 5 * 60 * 1000;
const SMS_RESEND_MS = 60 * 1000;
const SMS_MAX_ATTEMPTS = 5;

type UserWithRelations = {
  id: string;
  nickname: string | null;
  avatarUrl: string | null;
  roles: { role: string }[];
  photographer: { id: string; status: string; displayName: string } | null;
};

@Injectable()
export class AuthService {
  /** 验证码内存存储：单实例够用；多实例部署时换 Redis */
  private readonly smsCodes = new Map<string, SmsEntry>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly providers: AuthProviderRegistry,
  ) {}

  /** 发送登录验证码 */
  async sendSmsCode(phone: string) {
    const now = Date.now();
    const prev = this.smsCodes.get(phone);
    if (prev && now - prev.sentAt < SMS_RESEND_MS) {
      const wait = Math.ceil((SMS_RESEND_MS - (now - prev.sentAt)) / 1000);
      throw AppException.badRequest(`发送太频繁，请 ${wait} 秒后再试`);
    }

    const isProd = process.env.NODE_ENV === 'production';
    // 短信服务商未接入时，可用 SMS_MOCK=true 让生产环境也返回验证码（仅内测期）
    const useMock = !isProd || process.env.SMS_MOCK === 'true';
    const code = useMock ? (process.env.DEV_SMS_CODE ?? '123456') : String(randomInt(100000, 1000000));
    this.smsCodes.set(phone, { code, expiresAt: now + SMS_TTL_MS, sentAt: now, attempts: 0 });

    if (!useMock) {
      // TODO 接入短信服务商（阿里云/腾讯云），失败时应抛错并回滚存储
    }

    return {
      sent: true,
      // 生产环境不返回；开发/内测方便自测
      devCode: useMock ? code : undefined,
      expiresInSeconds: SMS_TTL_MS / 1000,
    };
  }

  /** 手机号 + 验证码登录；不存在则自动注册 */
  async smsLogin(dto: SmsLoginDto) {
    const entry = this.smsCodes.get(dto.phone);
    if (!entry || entry.expiresAt < Date.now()) {
      throw AppException.badRequest('验证码已过期，请重新获取');
    }
    if (entry.attempts >= SMS_MAX_ATTEMPTS) {
      this.smsCodes.delete(dto.phone);
      throw AppException.badRequest('验证码错误次数过多，请重新获取');
    }
    if (entry.code !== dto.code) {
      entry.attempts += 1;
      throw AppException.badRequest('验证码不正确');
    }
    this.smsCodes.delete(dto.phone);

    const phoneHash = hashField(dto.phone);
    const existing = await this.prisma.user.findUnique({
      where: { phoneHash },
      include: {
        roles: true,
        photographer: { select: { id: true, status: true, displayName: true } },
      },
    });

    if (existing) {
      if (existing.deletedAt || existing.status !== 'active') {
        throw AppException.forbidden('账号已被限制使用');
      }
      const user = existing as unknown as UserWithRelations;
      return {
        token: await this.signUser(user.id),
        user: this.serialize(user),
        isNew: false,
      };
    }

    const user = await this.prisma.user.create({
      data: {
        nickname: dto.nickname ?? this.defaultNickname(),
        phoneEnc: encryptField(dto.phone),
        phoneHash,
        roles: { create: { role: 'customer' } },
      },
      include: {
        roles: true,
        photographer: { select: { id: true, status: true, displayName: true } },
      },
    });

    return {
      token: await this.signUser(user.id),
      user: this.serialize(user as unknown as UserWithRelations),
      isNew: true,
    };
  }

  async login(dto: LoginDto) {
    const providerName = dto.provider ?? 'wechat';
    if (providerName === 'mock' && process.env.ALLOW_DEV_LOGIN !== 'true') {
      throw AppException.forbidden('生产环境已禁用开发登录');
    }

    const provider = this.providers.get(providerName);
    const oauth = await provider.code2Session(dto.code);

    const existing = await this.prisma.userIdentity.findUnique({
      where: { provider_externalId: { provider: providerName, externalId: oauth.externalId } },
      include: {
        user: {
          include: {
            roles: true,
            photographer: { select: { id: true, status: true, displayName: true } },
          },
        },
      },
    });

    if (existing) {
      if (existing.user.deletedAt || existing.user.status !== 'active') {
        throw AppException.forbidden('账号已被限制使用');
      }
      const user = existing.user as unknown as UserWithRelations;
      return {
        token: await this.signUser(user.id),
        user: this.serialize(user),
        isNew: false,
      };
    }

    const user = await this.prisma.user.create({
      data: {
        nickname: dto.nickname ?? this.defaultNickname(),
        avatarUrl: dto.avatarUrl,
        identities: {
          create: { provider: providerName, externalId: oauth.externalId, unionId: oauth.unionId },
        },
        roles: { create: { role: 'customer' } },
      },
      include: {
        roles: true,
        photographer: { select: { id: true, status: true, displayName: true } },
      },
    });

    return {
      token: await this.signUser(user.id),
      user: this.serialize(user as unknown as UserWithRelations),
      isNew: true,
    };
  }

  /** 开发登录：没有微信 AppID 时也能跑通全链路 */
  async devLogin(dto: DevLoginDto) {
    if (process.env.ALLOW_DEV_LOGIN !== 'true') {
      throw AppException.forbidden('开发登录未启用');
    }
    return this.login({
      provider: 'mock',
      code: dto.deviceId ?? 'demo-customer',
      nickname: dto.nickname,
    });
  }

  async me(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        roles: true,
        photographer: {
          select: { id: true, status: true, displayName: true, cityCode: true, ratingAvg: true, ratingCount: true },
        },
      },
    });
    if (!user) throw AppException.unauthorized();
    return this.serialize(user as unknown as UserWithRelations);
  }

  async signAdmin(adminId: string, role: string) {
    return this.jwt.signAsync({ sub: adminId, kind: 'admin', role });
  }

  private signUser(userId: string) {
    return this.jwt.signAsync({ sub: userId, kind: 'user' });
  }

  private serialize(user: UserWithRelations) {
    return {
      id: user.id,
      nickname: user.nickname,
      avatarUrl: user.avatarUrl,
      roles: user.roles.map((r) => r.role),
      photographer: user.photographer,
    };
  }

  private defaultNickname(): string {
    return `用户${Math.floor(100000 + Math.random() * 900000)}`;
  }
}

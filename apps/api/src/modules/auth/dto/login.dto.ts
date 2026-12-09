import { IsIn, IsNotEmpty, IsOptional, IsString, Length, Matches, MaxLength } from 'class-validator';

const PHONE_REGEX = /^1[3-9]\d{9}$/;

export class LoginDto {
  /** wechat=微信小程序；mock=开发调试 */
  @IsOptional()
  @IsIn(['wechat', 'mock', 'douyin', 'alipay'])
  provider?: string = 'wechat';

  @IsString()
  @IsNotEmpty()
  code!: string;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  nickname?: string;

  @IsOptional()
  @IsString()
  avatarUrl?: string;
}

export class DevLoginDto {
  /** 稳定设备标识，不传则用 demo 账号 */
  @IsOptional()
  @IsString()
  @MaxLength(64)
  deviceId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  nickname?: string;
}

export class SendSmsCodeDto {
  @IsString()
  @Matches(PHONE_REGEX, { message: '手机号格式不正确' })
  phone!: string;

  /** login=登录/注册；其余场景预留 */
  @IsOptional()
  @IsIn(['login'])
  scene?: string;
}

export class SmsLoginDto {
  @IsString()
  @Matches(PHONE_REGEX, { message: '手机号格式不正确' })
  phone!: string;

  @IsString()
  @Length(4, 6)
  code!: string;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  nickname?: string;

  /** 勾选用户协议（前端强制，后端兜底校验） */
  @IsOptional()
  agreed?: boolean;
}

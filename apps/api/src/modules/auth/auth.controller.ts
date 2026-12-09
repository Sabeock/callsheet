import { Body, Controller, Get, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { AuthUser } from '../../common/types/auth-user';
import { AuthService } from './auth.service';
import { DevLoginDto, LoginDto, SendSmsCodeDto, SmsLoginDto } from './dto/login.dto';

@ApiTags('认证')
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Public()
  @Post('login')
  @ApiOperation({ summary: '小程序登录（code 换 token）' })
  login(@Body() dto: LoginDto) {
    return this.auth.login(dto);
  }

  @Public()
  @Post('sms-code')
  @ApiOperation({ summary: '发送手机验证码' })
  sendSmsCode(@Body() dto: SendSmsCodeDto) {
    return this.auth.sendSmsCode(dto.phone);
  }

  @Public()
  @Post('sms-login')
  @ApiOperation({ summary: '手机号验证码登录（不存在则注册）' })
  smsLogin(@Body() dto: SmsLoginDto) {
    return this.auth.smsLogin(dto);
  }

  @Public()
  @Post('dev-login')
  @ApiOperation({ summary: '开发登录（无 AppID 时使用）' })
  devLogin(@Body() dto: DevLoginDto) {
    return this.auth.devLogin(dto);
  }

  @Get('me')
  @ApiBearerAuth()
  @ApiOperation({ summary: '当前登录用户' })
  me(@CurrentUser() user: AuthUser) {
    return this.auth.me(user.id);
  }
}

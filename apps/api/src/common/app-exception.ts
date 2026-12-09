import { HttpException, HttpStatus } from '@nestjs/common';

/**
 * 业务异常：统一错误码 + 用户可读信息。
 * 错误码分段：10xx 通用 / 20xx 身份 / 30xx 邀请与入驻 / 40xx 作品 / 50xx 发现与收藏 / 60xx 咨询 / 70xx 评价
 */
export class AppException extends HttpException {
  constructor(
    public readonly code: number,
    message: string,
    status: HttpStatus = HttpStatus.BAD_REQUEST,
    public readonly details?: unknown,
  ) {
    super({ code, message, details }, status);
  }

  static notFound(message = '资源不存在') {
    return new AppException(1004, message, HttpStatus.NOT_FOUND);
  }

  static forbidden(message = '无权操作') {
    return new AppException(1003, message, HttpStatus.FORBIDDEN);
  }

  static unauthorized(message = '请先登录') {
    return new AppException(1002, message, HttpStatus.UNAUTHORIZED);
  }

  static badRequest(message: string) {
    return new AppException(1001, message, HttpStatus.BAD_REQUEST);
  }

  static conflict(message: string) {
    return new AppException(1005, message, HttpStatus.CONFLICT);
  }
}

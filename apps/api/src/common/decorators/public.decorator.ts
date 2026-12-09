import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'isPublic';

/** 标记无需登录即可访问（仍会尝试解析登录态） */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);

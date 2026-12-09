import { SetMetadata } from '@nestjs/common';

export const ROLES_KEY = 'roles';

/** 需要的角色：customer / photographer / admin */
export const Roles = (...roles: string[]) => SetMetadata(ROLES_KEY, roles);

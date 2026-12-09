export interface AuthUser {
  id: string;
  kind: 'user' | 'admin';
  roles: string[];
  adminRole?: string;
  photographerId?: string;
  photographerStatus?: string;
}

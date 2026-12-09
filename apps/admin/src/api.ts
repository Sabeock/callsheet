const BASE = '/api/v1';

export interface ApiResult<T> {
  code: number;
  message: string;
  data: T;
}

export function getToken(): string {
  return localStorage.getItem('admin_token') ?? '';
}

export function setToken(token: string) {
  localStorage.setItem('admin_token', token);
}

export function clearToken() {
  localStorage.removeItem('admin_token');
}

export async function api<T>(
  path: string,
  options: { method?: string; data?: unknown } = {},
): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    method: options.method ?? 'GET',
    headers: {
      'Content-Type': 'application/json',
      ...(getToken() ? { Authorization: `Bearer ${getToken()}` } : {}),
    },
    body: options.data ? JSON.stringify(options.data) : undefined,
  });
  const body = (await res.json()) as ApiResult<T>;
  if (body.code !== 0) throw new Error(body.message || '请求失败');
  return body.data;
}

export interface AdminPhotographer {
  id: string;
  status: string;
  displayName: string;
  level: string;
  cityCode: string;
  styles: string[];
  douyinUniqueId: string | null;
  douyinHomepageUrl: string | null;
  douyinVerifiedAt: string | null;
  ratingAvg: number;
  ratingCount: number;
  acceptingOrders: boolean;
  pricePublic: boolean;
  rejectReason: string | null;
  createdAt: string;
  user?: { nickname: string | null; avatarUrl: string | null };
  _count?: { inquiries: number };
}

export function login(username: string, password: string) {
  return api<{ token: string; admin: { id: string; name: string; role: string } }>('/admin/auth/login', {
    method: 'POST',
    data: { username, password },
  });
}

export function listPhotographers(params: { status?: string; keyword?: string } = {}) {
  const qs = Object.entries(params)
    .filter(([, v]) => v)
    .map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`)
    .join('&');
  return api<{ items: AdminPhotographer[]; total: number }>(`/admin/photographers${qs ? `?${qs}` : ''}`);
}

export function getPhotographer(id: string) {
  return api<Record<string, unknown>>(`/admin/photographers/${id}`);
}

export function getLogs(id: string) {
  return api<{
    audits: { action: string; reason: string | null; operatorId: string | null; createdAt: string }[];
    actions: { action: string; reason: string | null; operatorId: string | null; createdAt: string }[];
  }>(`/admin/photographers/${id}/logs`);
}

export function approvePhotographer(id: string, level?: string) {
  return api(`/admin/photographers/${id}/approve`, { method: 'POST', data: { level } });
}

export function rejectPhotographer(id: string, reason: string) {
  return api(`/admin/photographers/${id}/reject`, { method: 'POST', data: { reason } });
}

export function moderatePhotographer(
  id: string,
  action: 'suspend' | 'resume' | 'hide' | 'unhide' | 'ban' | 'unban',
  reason: string,
) {
  return api(`/admin/photographers/${id}/moderate`, { method: 'POST', data: { action, reason } });
}

export function setPhotographerLevel(id: string, level: string, reason: string) {
  return api(`/admin/photographers/${id}/level`, { method: 'POST', data: { level, reason } });
}

// ============ 待办 / 投诉 / 申诉 / 财务 ============

export interface PendingSummary {
  complaints: number;
  appeals: number;
  payments: number;
  invoices: number;
  photographers: number;
  pendingPhotographers: number;
  pendingStudios: number;
}

export function getSummary() {
  return api<PendingSummary>('/admin/summary');
}

export interface ComplaintItem {
  id: string;
  reasonCode: string;
  reasonLabel: string;
  description: string | null;
  status: string;
  handledAction: string | null;
  result: string | null;
  createdAt: string;
  reporter: { id: string; nickname: string | null } | null;
  photographer: { id: string; displayName: string; level: string; status: string; userId: string } | null;
}

export function listComplaints(status?: string) {
  return api<ComplaintItem[]>(`/admin/complaints${status ? `?status=${status}` : ''}`);
}

export function handleComplaint(
  id: string,
  action: 'dismiss' | 'warn' | 'suspend' | 'hide' | 'ban',
  reason: string,
  notify: boolean,
) {
  return api(`/admin/complaints/${id}/handle`, { method: 'POST', data: { action, reason, notify } });
}

export interface AppealItem {
  id: string;
  photographerId: string;
  targetStatus: string;
  reason: string;
  status: string;
  handleReason: string | null;
  createdAt: string;
  photographer: { id: string; displayName: string; level: string; status: string } | null;
}

export function listAppeals(status?: string) {
  return api<AppealItem[]>(`/admin/appeals${status ? `?status=${status}` : ''}`);
}

export function handleAppeal(id: string, approved: boolean, reason: string) {
  return api(`/admin/appeals/${id}/handle`, { method: 'POST', data: { approved, reason } });
}

export interface AdminPayment {
  id: string;
  orderId: string;
  channel: string;
  method: string;
  amountCent: number;
  status: string;
  escrowStatus: string;
  voucherUrl: string | null;
  paidAt: string | null;
  createdAt: string;
  order?: {
    id: string;
    customer: { id: string; nickname: string | null } | null;
    photographer: { id: string; displayName: string } | null;
  } | null;
}

export function listPayments(status?: string) {
  return api<AdminPayment[]>(`/admin/payments${status ? `?status=${status}` : ''}`);
}

export function confirmPayment(id: string, tradeNo?: string, remark?: string) {
  return api(`/admin/payments/${id}/confirm`, { method: 'POST', data: { tradeNo, remark } });
}

export interface AdminInvoice {
  id: string;
  orderId: string;
  invoiceType: string;
  titleType: string;
  title: string;
  taxNo: string | null;
  amountCent: number;
  status: string;
  fileUrl: string | null;
  createdAt: string;
  order?: { id: string; photographer: { id: string; displayName: string } | null } | null;
}

export function listInvoices(status?: string) {
  return api<AdminInvoice[]>(`/admin/invoices${status ? `?status=${status}` : ''}`);
}

export function issueInvoice(id: string, fileUrl?: string) {
  return api(`/admin/invoices/${id}/issue`, { method: 'POST', data: { fileUrl } });
}

export function rejectInvoice(id: string, reason: string) {
  return api(`/admin/invoices/${id}/reject`, { method: 'POST', data: { reason } });
}

// ============ 团队（服务商） ============

export interface AdminStudio {
  id: string;
  slug: string;
  name: string;
  nameEn: string | null;
  logoUrl: string | null;
  coverUrl: string | null;
  cityCode: string;
  foundedYear: number | null;
  tagline: string | null;
  intro: string | null;
  headcount: number | null;
  businessCount: number | null;
  executionCount: number | null;
  photographerCount: number | null;
  postCount: number | null;
  categories: string[];
  styles: string[];
  serviceCities: string[];
  acceptsTravel: boolean;
  legalName: string | null;
  licenseNo: string | null;
  licenseImageUrl: string | null;
  invoiceTypes: string[];
  bankName: string | null;
  bankAccountName: string | null;
  partners: string[];
  level: string;
  status: string;
  ratingAvg: number;
  ratingCount: number;
  members?: { photographerId: string; role: string }[];
  packages?: { id: string; title: string; priceCent: number | null }[];
  createdAt: string;
}

export function listStudios(status?: string) {
  return api<AdminStudio[]>(`/admin/studios${status ? `?status=${status}` : ''}`);
}

export function getStudio(id: string) {
  return api<AdminStudio>(`/admin/studios/${id}`);
}

export function approveStudio(id: string, level: string) {
  return api(`/admin/studios/${id}/approve`, { method: 'POST', data: { level } });
}

export function rejectStudio(id: string, reason: string) {
  return api(`/admin/studios/${id}/reject`, { method: 'POST', data: { reason } });
}

export function setStudioLevel(id: string, level: string, reason: string) {
  return api(`/admin/studios/${id}/level`, { method: 'POST', data: { level, reason } });
}

export function moderateStudio(
  id: string,
  action: 'suspend' | 'resume' | 'hide' | 'unhide' | 'ban' | 'unban',
) {
  return api(`/admin/studios/${id}/moderate`, { method: 'POST', data: { action } });
}

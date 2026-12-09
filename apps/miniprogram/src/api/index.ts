import { request, BASE_URL } from './request';

/** 摄影师身份：内部用 S/A/B/C，对外只展示身份名，不暴露排名感 */
export const PHOTOGRAPHER_LEVELS: Record<string, string> = {
  S: '首席',
  A: '认证',
  B: '新锐',
  C: '入驻',
};

export function levelTitle(level: string | null | undefined): string {
  if (!level) return '';
  return PHOTOGRAPHER_LEVELS[level] ?? level;
}

export interface Category {
  code: string;
  name: string;
  sort: number;
}

export interface City {
  code: string;
  name: string;
}

export interface StyleTag {
  code: string;
  name: string;
  group: string;
}

export interface PhotographerCard {
  id: string;
  displayName: string;
  cityCode: string;
  level: string;
  styles: string[];
  experienceYears?: number;
  acceptingOrders: boolean;
  ratingAvg: number;
  ratingCount: number;
  favoriteCount: number;
  avatarUrl: string | null;
  coverUrl: string | null;
  douyin: { uniqueId: string; verified: boolean } | null;
  minPriceCent: number | null;
  priceTitle: string | null;
  caseTags: string[];
  slots: string[];
}

export interface PhotographerPackage {
  id: string;
  title: string;
  categoryCode: string;
  cityCode: string;
  priceCent: number;
  priceMinCent: number;
  priceMaxCent: number;
  durationHours: number | null;
  durationMinutes: number | null;
  deliverables: Record<string, number> | null;
}

export interface PhotographerCase {
  id: string;
  title: string;
  clientType: string;
  clientName: string | null;
  clientVisible: boolean;
  year: number | null;
  description: string | null;
}

export interface AvailabilitySlot {
  date: string;
  status: string;
  halfDay: string;
}

export interface PhotographerDetail {
  id: string;
  status: string;
  displayName: string;
  cityCode: string;
  styles: string[];
  experienceYears: number | null;
  bio: string | null;
  equipment: string | null;
  acceptingOrders: boolean;
  ratingAvg: number;
  ratingCount: number;
  favoriteCount: number;
  level: string;
  avatarUrl: string | null;
  douyin: { secUid: string; uniqueId: string; homepageUrl: string; verified: boolean } | null;
  packages: PhotographerPackage[];
  availability: AvailabilitySlot[];
  cases: PhotographerCase[];
  /** 所属团队（品牌服务商旗下摄影师） */
  studio: {
    id: string;
    name: string;
    slug: string;
    level: string;
    headcount: number | null;
    businessCount: number | null;
    executionCount: number | null;
    photographerCount: number | null;
    postCount: number | null;
    partners: string[];
  } | null;
  albums: {
    id: string;
    title: string;
    media: { id: string; url: string; width: number | null; height: number | null }[];
  }[];
}

export interface HomeData {
  banners: unknown[];
  categories: Category[];
  cities: City[];
  photographers: PhotographerCard[];
  albums: {
    id: string;
    title: string;
    photographerId: string;
    photographerName: string;
    cityCode: string;
    coverUrl: string;
    mediaCount: number;
  }[];
}

export function getHome() {
  return request<HomeData>('/discovery/home');
}

export function listPhotographers(params: {
  cityCode?: string;
  categoryCode?: string;
  style?: string;
  level?: string;
  availableDate?: string;
  keyword?: string;
}) {
  const qs = Object.entries(params)
    .filter(([, v]) => v !== undefined && v !== '')
    .map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`)
    .join('&');
  return request<{ items: PhotographerCard[]; hasMore: boolean; nextCursor: string | null }>(
    `/discovery/photographers${qs ? `?${qs}` : ''}`,
  );
}

export function getPhotographer(id: string) {
  return request<PhotographerDetail>(`/photographers/${id}`);
}

export function getCategories() {
  return request<Category[]>('/discovery/categories');
}

export function getCities() {
  return request<City[]>('/discovery/cities');
}

export function getStyleTags() {
  return request<StyleTag[]>('/discovery/styles');
}

// ============ 摄影师侧 ============

export type PhotographerStatus = 'pending' | 'approved' | 'rejected' | 'suspended';

export interface MyPhotographer {
  id: string;
  status: PhotographerStatus;
  displayName: string;
  cityCode: string;
  styles: string[];
  experienceYears: number | null;
  bio: string | null;
  equipment: string | null;
  acceptingOrders: boolean;
  pricePublic: boolean;
  rejectReason: string | null;
  level: string;
  ratingAvg: number;
  ratingCount: number;
  douyin: { secUid?: string; uniqueId?: string; homepageUrl?: string; verified: boolean } | null;
  packages: PhotographerPackage[];
  availability: AvailabilitySlot[];
  albums: { id: string; title: string; media: { id: string; url: string }[] }[];
}

export function getMyPhotographer() {
  return request<MyPhotographer | null>('/photographers/me');
}

export function applyPhotographer(payload: {
  displayName: string;
  cityCode: string;
  styles: string[];
  douyinProfile: string;
  experienceYears?: number;
  bio?: string;
  equipment?: string;
}) {
  return request<{ id: string; status: string }>('/photographers/apply', {
    method: 'POST',
    data: payload as unknown as Record<string, unknown>,
  });
}

export function checkInviteCode(code: string) {
  return request<{ valid: boolean; reason: string | null; message: string; remaining?: number }>(
    `/invitations/${encodeURIComponent(code)}`,
  );
}

export function getMyAvailability(from?: string, to?: string) {
  const qs = [from ? `from=${from}` : '', to ? `to=${to}` : ''].filter(Boolean).join('&');
  return request<AvailabilitySlot[]>(`/photographers/me/availability${qs ? `?${qs}` : ''}`);
}

export function saveAvailability(items: { date: string; status: string; halfDay?: string }[]) {
  return request<{ saved: number }>('/photographers/me/availability', {
    method: 'PUT',
    data: { items } as unknown as Record<string, unknown>,
  });
}

export function updateMyProfile(payload: Record<string, unknown>) {
  return request('/photographers/me', { method: 'PATCH', data: payload });
}

export interface InquiryItem {
  id: string;
  status: string;
  categoryCode: string;
  cityCode: string;
  preferredDateFrom: string | null;
  preferredDateTo: string | null;
  budgetMinCent: number | null;
  budgetMaxCent: number | null;
  description: string;
  createdAt: string;
  customer?: { id: string; nickname: string; avatarUrl: string | null };
  photographer?: { id: string; displayName: string };
}

export function listInquiries(role: 'customer' | 'photographer', status?: string) {
  const qs = [`role=${role}`, status ? `status=${status}` : ''].filter(Boolean).join('&');
  return request<InquiryItem[]>(`/inquiries?${qs}`);
}

export function acceptInquiry(
  id: string,
  payload: { amountMinCent: number; amountMaxCent: number; note?: string },
) {
  return request(`/inquiries/${id}/accept`, {
    method: 'POST',
    data: payload as unknown as Record<string, unknown>,
  });
}

export function declineInquiry(id: string, reason?: string) {
  return request(`/inquiries/${id}/decline`, {
    method: 'POST',
    data: { reason } as unknown as Record<string, unknown>,
  });
}

// ============ 申诉 / 投诉 ============

export interface AppealItem {
  id: string;
  targetStatus: string;
  reason: string;
  status: 'pending' | 'approved' | 'rejected';
  handleReason: string | null;
  createdAt: string;
}

export function createAppeal(reason: string) {
  return request<AppealItem>('/photographers/me/appeals', {
    method: 'POST',
    data: { reason } as unknown as Record<string, unknown>,
  });
}

export function listMyAppeals() {
  return request<AppealItem[]>('/photographers/me/appeals');
}

export function createComplaint(payload: { targetId: string; reasonCode: string; description: string }) {
  return request('/complaints', {
    method: 'POST',
    data: { targetType: 'photographer', ...payload } as unknown as Record<string, unknown>,
  });
}

// ============ 团队（服务商） ============

export interface StudioApplyPayload {
  name: string;
  nameEn?: string;
  logoUrl?: string;
  coverUrl?: string;
  cityCode: string;
  foundedYear?: number;
  tagline: string;
  intro?: string;
  headcount: number;
  businessCount?: number;
  executionCount?: number;
  photographerCount?: number;
  postCount?: number;
  categories: string[];
  styles: string[];
  serviceCities: string[];
  acceptsTravel?: boolean;
  legalName: string;
  licenseNo: string;
  licenseImageUrl: string;
  invoiceTypes: string[];
  bankName: string;
  bankAccount: string;
  bankAccountName: string;
  partners?: string[];
}

export interface MyStudio {
  id: string;
  slug: string;
  name: string;
  logoUrl?: string | null;
  status: string;
  level: string;
  tagline: string;
  headcount: number;
  businessCount: number | null;
  executionCount: number | null;
  photographerCount: number | null;
  postCount: number | null;
  bulkMinPieces: number | null;
  bulkDiscountRate: number | null;
  rushSurchargeRate: number | null;
  groupMinPersons: number | null;
  groupSurchargeRate: number | null;
  showBulkDiscount: boolean;
  showRushSurcharge: boolean;
  showGroupSurcharge: boolean;
  members: Array<{
    photographerId: string;
    role: string;
    photographer: { id: string; displayName: string; level: string; status: string } | null;
  }>;
  packages: Array<{ id: string; title: string; categoryCode: string; priceCent: number | null }>;
}

export function applyStudio(payload: StudioApplyPayload) {
  return request<{ id: string; slug: string; status: string }>('/studios/apply', {
    method: 'POST',
    data: payload as unknown as Record<string, unknown>,
  });
}

export function getMyStudio() {
  return request<MyStudio | null>('/studios/me');
}

export interface StudioMemberCard {
  photographerId: string;
  role: string;
  displayName: string;
  level: string;
  styles: string[];
  ratingAvg: number;
  ratingCount: number;
  status: string;
  avatarUrl: string | null;
  coverUrl: string | null;
  rates: Array<{ title: string; priceCent: number | null }>;
}

export interface StudioDetail {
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
  partners: string[];
  level: string;
  status: string;
  pricePublic: boolean;
  ratingAvg: number;
  ratingCount: number;
  favoriteCount: number;
  bulkMinPieces: number | null;
  bulkDiscountRate: number | null;
  rushSurchargeRate: number | null;
  groupMinPersons: number | null;
  groupSurchargeRate: number | null;
  showBulkDiscount: boolean;
  showRushSurcharge: boolean;
  showGroupSurcharge: boolean;
  members: StudioMemberCard[];
  packages: Array<{
    id: string;
    title: string;
    categoryCode: string;
    priceCent: number | null;
    durationHours: number | null;
    deliverables: Record<string, number> | null;
  }>;
  availability: Array<{ date: string; status: string }>;
}

export function getStudioDetail(idOrSlug: string) {
  return request<StudioDetail>(`/studios/${encodeURIComponent(idOrSlug)}`);
}

export interface StudioCard {
  id: string;
  slug: string;
  name: string;
  logoUrl: string | null;
  coverUrl: string | null;
  cityCode: string;
  tagline: string | null;
  level: string;
  headcount: number | null;
  businessCount: number | null;
  executionCount: number | null;
  photographerCount: number | null;
  postCount: number | null;
  categories: string[];
  styles: string[];
  partners: string[];
  ratingAvg: number;
  ratingCount: number;
  pricePublic: boolean;
  minPriceCent: number | null;
  priceTitle: string | null;
}

export function listStudios(params: {
  cityCode?: string;
  categoryCode?: string;
  style?: string;
  availableDate?: string;
} = {}) {
  const qs = Object.entries(params)
    .filter(([, v]) => v)
    .map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`)
    .join('&');
  return request<StudioCard[]>(`/studios${qs ? `?${qs}` : ''}`);
}

// ============ 团队后台 ============

export interface StudioMemberRow {
  photographerId: string;
  role: string;
  isPublic: boolean;
  joinedAt: string;
  photographer: { id: string; displayName: string; level: string; status: string } | null;
}

export function getStudioAvailability() {
  return request<Array<{ date: string; status: string; note: string | null }>>('/studios/me/availability');
}

export function saveStudioAvailability(items: { date: string; status: string }[]) {
  return request<{ saved: number }>('/studios/me/availability', {
    method: 'PUT',
    data: { items } as unknown as Record<string, unknown>,
  });
}

export function listStudioMembers() {
  return request<StudioMemberRow[]>('/studios/me/members');
}

export function removeStudioMember(photographerId: string) {
  return request(`/studios/me/members/${photographerId}`, { method: 'DELETE' });
}

export interface StudioMemberDetail {
  photographer: {
    id: string;
    displayName: string;
    level: string;
    status: string;
    pricePublic: boolean;
    user: { avatarUrl: string | null } | null;
  };
  availability: Array<{ date: string; status: string }>;
  rates: Array<{ id: string; title: string; priceCent: number | null; sort: number }>;
}

export function getStudioMember(photographerId: string) {
  return request<StudioMemberDetail>(`/studios/me/members/${photographerId}`);
}

export function saveMemberAvailability(photographerId: string, items: { date: string; status: string }[]) {
  return request<{ saved: number }>(`/studios/me/members/${photographerId}/availability`, {
    method: 'PUT',
    data: { items } as unknown as Record<string, unknown>,
  });
}

export function saveMemberRates(
  photographerId: string,
  rates: Array<{ title: string; priceCent?: number }>,
) {
  return request<{ saved: number }>(`/studios/me/members/${photographerId}/rates`, {
    method: 'PUT',
    data: { rates } as unknown as Record<string, unknown>,
  });
}

export function updateStudioRules(rules: {
  bulkMinPieces?: number;
  bulkDiscountRate?: number;
  rushSurchargeRate?: number;
  groupMinPersons?: number;
  groupSurchargeRate?: number;
  showBulkDiscount?: boolean;
  showRushSurcharge?: boolean;
  showGroupSurcharge?: boolean;
}) {
  return request('/studios/me/rules', {
    method: 'PUT',
    data: rules as unknown as Record<string, unknown>,
  });
}

export interface StudioInquiry {
  id: string;
  status: string;
  categoryCode: string;
  cityCode: string;
  preferredDateFrom: string | null;
  preferredDateTo: string | null;
  budgetMinCent: number | null;
  budgetMaxCent: number | null;
  description: string;
  createdAt: string;
  customer: { id: string; nickname: string | null; avatarUrl: string | null };
  photographer: { id: string; displayName: string };
  preferredPhotographerId: string | null;
}

export function listStudioInquiries(status?: string) {
  return request<StudioInquiry[]>(`/studios/me/inquiries${status ? `?status=${status}` : ''}`);
}

export function respondStudioInquiry(
  id: string,
  action: 'accept' | 'decline',
  reason?: string,
) {
  return request(`/studios/me/inquiries/${id}/respond`, {
    method: 'POST',
    data: { action, ...(reason ? { reason } : {}) } as unknown as Record<string, unknown>,
  });
}

export function assignStudioInquiry(id: string, photographerId: string) {
  return request(`/studios/me/inquiries/${id}/assign`, {
    method: 'POST',
    data: { photographerId } as unknown as Record<string, unknown>,
  });
}

/** 通用图片上传（LOGO / 封面 / 营业执照） */
export function uploadImage(filePath: string): Promise<{ url: string; key: string }> {  return new Promise((resolve, reject) => {
    const token = uni.getStorageSync('token') as string | undefined;
    uni.uploadFile({
      url: `${BASE_URL}/uploads/image`,
      filePath,
      name: 'file',
      header: token ? { Authorization: `Bearer ${token}` } : {},
      success: (res) => {
        try {
          const body = JSON.parse(res.data) as { code: number; message: string; data: { url: string; key: string } };
          if (body.code === 0) resolve(body.data);
          else reject(new Error(body.message));
        } catch (e) {
          reject(new Error('上传失败'));
        }
      },
      fail: () => reject(new Error('上传失败')),
    });
  });
}

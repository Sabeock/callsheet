<template>
  <view class="page">
    <view class="topbar">
      <text class="back" @tap="goBack">返回</text>
      <text class="title">工作台</text>
      <text class="back" />
    </view>

    <view v-if="loading" class="hint"><text class="hint-text">加载中…</text></view>

    <!-- 不是摄影师：开发期可直接切到演示账号 -->
    <view v-else-if="!profile" class="state">
      <text class="state-title">你还不是摄影师</text>
      <text class="state-desc">需要先申请入驻，平台审核通过后才能使用工作台。</text>
      <view class="state-actions">
        <view class="btn-primary" @tap="goApply">去申请入驻</view>
        <!-- #ifdef H5 -->
        <view class="dev-link" @tap="switchToDemoPhotographer">
          <text class="dev-text">开发调试：用演示摄影师身份进入</text>
        </view>
        <!-- #endif -->
      </view>
    </view>

    <view v-else>
      <!-- 身份 -->
      <view class="head">
        <view class="head-row">
          <text class="name">{{ profile.displayName }}</text>
          <text class="level">{{ levelTitle(profile.level) }}</text>
        </view>
        <text class="head-meta">{{ statusText }} · {{ cityLabel(profile.cityCode) }}</text>
      </view>

      <view v-if="profile.status !== 'approved'" class="warn">
        <text class="warn-text">尚未通过审核，审核通过后才能接收咨询。</text>
      </view>

      <!-- 被处置时可以申诉 -->
      <view v-if="needAppeal" class="appeal-box">
        <text class="appeal-title">对处理结果有异议？</text>
        <text class="appeal-desc">账号被暂停 / 下架 / 封禁时，可以向平台申诉。</text>

        <view v-if="myAppeal && myAppeal.status === 'pending'" class="appeal-done">
          <text class="appeal-desc">申诉已提交，等待平台核实。</text>
        </view>
        <view v-else-if="myAppeal && myAppeal.status === 'rejected'" class="appeal-done">
          <text class="appeal-desc">上次申诉未通过：{{ myAppeal.handleReason }}</text>
        </view>

        <view v-if="!myAppeal || myAppeal.status === 'rejected'" class="appeal-form">
          <textarea
            v-model="appealReason"
            class="appeal-input"
            placeholder="说明当时的情况，以及能证明的材料"
            maxlength="1000"
          />
          <view class="btn-primary appeal-btn" @tap="submitAppeal">提交申诉</view>
        </view>
      </view>

      <!-- 待处理咨询 -->
      <view class="section">
        <view class="section-head">
          <text class="section-title">待处理咨询</text>
          <text class="section-note num">{{ pendingInquiries.length }}</text>
        </view>

        <view v-for="inq in pendingInquiries" :key="inq.id" class="inquiry">
          <view class="inquiry-top">
            <text class="inquiry-customer">{{ inq.customer?.nickname ?? '客户' }}</text>
            <text class="inquiry-date num">{{ dateText(inq) }}</text>
          </view>
          <text class="inquiry-desc">{{ inq.description }}</text>
          <view class="inquiry-actions">
            <text class="btn-small" @tap="accept(inq)">接受并报价</text>
            <text class="btn-small btn-small--ghost" @tap="decline(inq)">婉拒</text>
          </view>
        </view>

        <view v-if="pendingInquiries.length === 0" class="empty">
          <text class="empty-text">暂时没有新的咨询</text>
        </view>
      </view>

      <!-- 档期 -->
      <view class="section">
        <view class="section-head">
          <text class="section-title">档期</text>
          <text class="section-note">点日期切换可约 / 不接</text>
        </view>
        <view class="calendar">
          <view v-for="d in calendarDays" :key="d.date" class="day-cell" @tap="toggleDay(d)">
            <view :class="['day-block', `day-block--${d.status}`, d.isToday ? 'day-block--today' : '']">
              <text class="day-num num">{{ d.day }}</text>
            </view>
          </view>
        </view>
        <view class="legend">
          <view class="legend-item"><view class="legend-dot legend-dot--available" /><text class="legend-text">可约</text></view>
          <view class="legend-item"><view class="legend-dot legend-dot--unavailable" /><text class="legend-text">不接</text></view>
          <view class="legend-item"><view class="legend-dot legend-dot--booked" /><text class="legend-text">已排满</text></view>
        </view>
      </view>

      <!-- 设置 -->
      <view class="section">
        <view class="section-head">
          <text class="section-title">设置</text>
        </view>

        <view class="setting" @tap="toggleSetting('acceptingOrders')">
          <view class="setting-left">
            <text class="setting-name">接受新咨询</text>
            <text class="setting-desc">关闭后主页显示暂停接单</text>
          </view>
          <text :class="['switch-text', profile.acceptingOrders ? 'switch-text--on' : '']">
            {{ profile.acceptingOrders ? '已开启' : '已关闭' }}
          </text>
        </view>

        <view class="setting" @tap="toggleSetting('pricePublic')">
          <view class="setting-left">
            <text class="setting-name">公开报价</text>
            <text class="setting-desc">关闭后主页显示「面议」，不展示具体数字</text>
          </view>
          <text :class="['switch-text', profile.pricePublic ? 'switch-text--on' : '']">
            {{ profile.pricePublic ? '公开' : '面议' }}
          </text>
        </view>

        <view class="setting" @tap="editProfile">
          <view class="setting-left">
            <text class="setting-name">编辑资料</text>
            <text class="setting-desc">简介、风格、抖音链接</text>
          </view>
          <text class="switch-text">›</text>
        </view>
      </view>

      <view class="bottom-space" />
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import {
  acceptInquiry,
  createAppeal,
  declineInquiry,
  getCities,
  getMyAvailability,
  getMyPhotographer,
  listInquiries,
  listMyAppeals,
  levelTitle,
  saveAvailability,
  updateMyProfile,
  type AppealItem,
  type City,
  type InquiryItem,
  type MyPhotographer,
} from '@/api/index';
import { ensureDevLogin, request } from '@/api/request';

const loading = ref(true);
const profile = ref<MyPhotographer | null>(null);
const inquiries = ref<InquiryItem[]>([]);
const cities = ref<City[]>([]);
const availMap = ref<Record<string, string>>({});
const appealReason = ref('');
const myAppeal = ref<AppealItem | null>(null);

const needAppeal = computed(() =>
  ['suspended', 'hidden', 'banned'].includes(profile.value?.status ?? ''),
);

const statusText = computed(() => {
  const map: Record<string, string> = {
    pending: '审核中',
    approved: '已入驻',
    rejected: '未通过审核',
    suspended: '已暂停',
  };
  return map[profile.value?.status ?? ''] ?? '';
});

const pendingInquiries = computed(() => inquiries.value.filter((i) => i.status === 'submitted'));

const calendarDays = computed(() => {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const days: { date: string; day: number; status: string; isToday: boolean }[] = [];
  for (let i = 0; i < 30; i += 1) {
    const d = new Date(today.getTime() + i * 86400000);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    days.push({
      date: key,
      day: d.getDate(),
      status: availMap.value[key] ?? 'available',
      isToday: i === 0,
    });
  }
  return days;
});

function cityLabel(code: string) {
  return cities.value.find((c) => c.code === code)?.name ?? code;
}

function dateText(inq: InquiryItem) {
  if (!inq.preferredDateFrom) return '';
  const d = inq.preferredDateFrom.slice(0, 10); // 2026-11-08
  return d.slice(5).replace('-', '/');
}

function goBack() {
  uni.navigateBack({ delta: 1 });
}

function goApply() {
  uni.navigateTo({ url: '/pages/apply/index' });
}

async function switchToDemoPhotographer() {
  const data = await request<{ token: string }>('/auth/dev-login', {
    method: 'POST',
    data: { deviceId: 'seed:22222222-2222-4222-8222-000000000001' } as unknown as Record<string, unknown>,
  });
  uni.setStorageSync('token', data.token);
  await load();
}

async function load() {
  loading.value = true;
  try {
    await ensureDevLogin();
    const [me, cityList] = await Promise.all([getMyPhotographer(), getCities()]);
    cities.value = cityList;
    profile.value = me;

    if (me) {
      const [avail, inq, appeals] = await Promise.all([
        getMyAvailability(),
        listInquiries('photographer'),
        listMyAppeals().catch(() => [] as AppealItem[]),
      ]);
      const map: Record<string, string> = {};
      for (const a of avail) map[a.date] = a.status;
      availMap.value = map;
      inquiries.value = inq;
      myAppeal.value = appeals.find((a) => a.status === 'pending') ?? appeals[0] ?? null;
    }
  } finally {
    loading.value = false;
  }
}

async function toggleDay(d: { date: string; status: string }) {
  if (!profile.value || profile.value.status !== 'approved') {
    uni.showToast({ title: '审核通过后才能修改档期', icon: 'none' });
    return;
  }
  const next = d.status === 'available' ? 'unavailable' : 'available';
  availMap.value = { ...availMap.value, [d.date]: next };
  try {
    await saveAvailability([{ date: d.date, status: next }]);
  } catch {
    // 失败回滚
    availMap.value = { ...availMap.value, [d.date]: d.status };
  }
}

async function accept(inq: InquiryItem) {
  const pkg = profile.value?.packages?.[0];
  if (!pkg) {
    uni.showToast({ title: '请先设置报价再接受咨询', icon: 'none' });
    return;
  }
  const price = pkg.priceCent ?? pkg.priceMinCent;
  await acceptInquiry(inq.id, {
    amountMinCent: price,
    amountMaxCent: price,
    note: pkg.title,
  });
  uni.showToast({ title: '已接受，等待客户确认', icon: 'none' });
  await load();
}

async function decline(inq: InquiryItem) {
  await declineInquiry(inq.id, '档期已满');
  uni.showToast({ title: '已婉拒', icon: 'none' });
  await load();
}

async function toggleSetting(key: 'acceptingOrders' | 'pricePublic') {
  if (!profile.value) return;
  const next = !profile.value[key];
  await updateMyProfile({ [key]: next } as unknown as Record<string, unknown>);
  profile.value = { ...profile.value, [key]: next };
}

function editProfile() {
  uni.showToast({ title: '资料编辑即将上线', icon: 'none' });
}

async function submitAppeal() {
  if (!appealReason.value.trim()) {
    uni.showToast({ title: '请填写申诉理由', icon: 'none' });
    return;
  }
  try {
    await createAppeal(appealReason.value.trim());
    uni.showToast({ title: '申诉已提交', icon: 'none' });
    appealReason.value = '';
    await load();
  } catch {
    /* request 内部已提示 */
  }
}

onMounted(load);
</script>

<style lang="scss" scoped>
.page {
  min-height: 100vh;
  background: $ground;
  padding: 0 $page-x 80rpx;
}

.topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 104rpx;
}

.back {
  font-size: 26rpx;
  color: $ink-2;
  min-width: 80rpx;
}

.title {
  font-size: 30rpx;
  font-weight: 600;
}

.hint {
  padding: 120rpx 0;
  text-align: center;
}

.hint-text {
  font-size: 26rpx;
  color: $ink-3;
}

.state {
  padding: 60rpx 0;
}

.state-title {
  display: block;
  font-size: 40rpx;
  font-weight: 600;
}

.state-desc {
  display: block;
  margin-top: 12rpx;
  font-size: 26rpx;
  color: $ink-2;
  line-height: 1.6;
}

.state-actions {
  margin-top: 40rpx;
}

.dev-link {
  margin-top: 32rpx;
  text-align: center;
}

.dev-text {
  font-size: 22rpx;
  color: $ink-3;
}

.head {
  padding: 24rpx 0 32rpx;
  border-bottom: 1rpx solid $line;
}

.head-row {
  display: flex;
  align-items: baseline;
  gap: 12rpx;
}

.name {
  font-size: 44rpx;
  font-weight: 600;
  letter-spacing: -0.02em;
}

.level {
  font-size: 26rpx;
  font-weight: 600;
  color: $accent;
}

.head-meta {
  display: block;
  margin-top: 8rpx;
  font-size: 24rpx;
  color: $ink-2;
}

.warn {
  margin-top: 24rpx;
  padding: 20rpx;
  background: #f3e7e4;
}

.warn-text {
  font-size: 24rpx;
  color: $accent;
}

.appeal-box {
  margin-top: 24rpx;
  padding: 24rpx;
  background: $surface;
  border-left: 4rpx solid $accent;
}

.appeal-title {
  display: block;
  font-size: 30rpx;
  font-weight: 600;
}

.appeal-desc {
  display: block;
  margin-top: 8rpx;
  font-size: 24rpx;
  color: $ink-2;
  line-height: 1.6;
}

.appeal-done {
  margin-top: 12rpx;
}

.appeal-form {
  margin-top: 16rpx;
}

.appeal-input {
  width: 100%;
  height: 180rpx;
  padding: 16rpx;
  background: $ground;
  font-size: 26rpx;
  line-height: 1.6;
}

.appeal-btn {
  margin-top: 16rpx;
  height: 80rpx;
  font-size: 28rpx;
}

.section {
  padding-top: 48rpx;
}

.section-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  padding-bottom: 16rpx;
  border-bottom: 1rpx solid $line;
}

.section-title {
  font-size: 32rpx;
  font-weight: 600;
}

.section-note {
  font-size: 22rpx;
  color: $ink-3;
}

.inquiry {
  padding: 24rpx 0;
  border-bottom: 1rpx solid $line;
}

.inquiry-top {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
}

.inquiry-customer {
  font-size: 28rpx;
  font-weight: 600;
}

.inquiry-date {
  font-size: 22rpx;
  color: $ink-3;
}

.inquiry-desc {
  display: block;
  margin-top: 8rpx;
  font-size: 26rpx;
  color: $ink-2;
  line-height: 1.5;
}

.inquiry-actions {
  display: flex;
  gap: 16rpx;
  margin-top: 20rpx;
}

.btn-small {
  padding: 12rpx 24rpx;
  font-size: 24rpx;
  color: #fff;
  background: $ink;
}

.btn-small--ghost {
  color: $ink;
  background: transparent;
  border: 1rpx solid $line;
}

.empty {
  padding: 48rpx 0;
  text-align: center;
}

.empty-text {
  font-size: 24rpx;
  color: $ink-3;
}

.calendar {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 6rpx;
  margin-top: 20rpx;
}

.day-cell {
  aspect-ratio: 1;
}

.day-block {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
}

.day-num {
  font-size: 22rpx;
}

.day-block--available {
  background: $ink;
}

.day-block--available .day-num {
  color: #fff;
}

.day-block--unavailable {
  background: #e6e2da;
}

.day-block--unavailable .day-num {
  color: $ink-3;
}

.day-block--booked {
  background: #b9b3a8;
}

.day-block--booked .day-num {
  color: #fff;
}

.day-block--today {
  outline: 2rpx solid $accent;
  outline-offset: -2rpx;
}

.legend {
  display: flex;
  gap: 24rpx;
  margin-top: 20rpx;
}

.legend-item {
  display: flex;
  align-items: center;
  gap: 8rpx;
}

.legend-dot {
  width: 16rpx;
  height: 16rpx;
}

.legend-dot--available {
  background: $ink;
}

.legend-dot--unavailable {
  background: #e6e2da;
}

.legend-dot--booked {
  background: #b9b3a8;
}

.legend-text {
  font-size: 22rpx;
  color: $ink-3;
}

.setting {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 26rpx 0;
  border-bottom: 1rpx solid $line;
}

.setting-left {
  flex: 1;
  margin-right: 24rpx;
}

.setting-name {
  display: block;
  font-size: 28rpx;
}

.setting-desc {
  display: block;
  margin-top: 4rpx;
  font-size: 22rpx;
  color: $ink-3;
}

.switch-text {
  font-size: 24rpx;
  color: $ink-3;
}

.switch-text--on {
  color: $ink;
  font-weight: 600;
}

.bottom-space {
  height: 120rpx;
}
</style>

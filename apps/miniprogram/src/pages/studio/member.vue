<template>
  <view class="page">
    <view class="topbar">
      <text class="back" @tap="goBack">返回</text>
      <text class="title">成员管理</text>
      <text class="back" />
    </view>

    <view v-if="loading" class="hint"><text class="hint-text">加载中…</text></view>

    <template v-else-if="data">
      <view class="head">
        <text class="name">{{ data.photographer.displayName }}</text>
        <text class="meta">{{ levelTitle(data.photographer.level) }} · 团队负责定价</text>
      </view>

      <!-- 报价项：名称和价格都由团队自己定 -->
      <view class="section">
        <view class="section-head">
          <text class="section-title">报价项</text>
          <text class="section-note">单位：元 / 单条</text>
        </view>

        <view v-for="(item, i) in rateItems" :key="i" class="rate-item">
          <input
            v-model="item.title"
            class="rate-title-input"
            placeholder="名称，如 手机片 / 相机片"
            maxlength="64"
          />
          <view class="rate-price-row">
            <input
              v-model="item.price"
              class="rate-price-input num"
              type="digit"
              placeholder="面议"
            />
            <text class="rate-unit">元</text>
            <text class="rate-remove" @tap="removeRate(i)">删除</text>
          </view>
        </view>

        <view v-if="rateItems.length === 0" class="empty">
          <text class="empty-text">还没有报价项</text>
        </view>

        <view class="add-row" @tap="addRate">
          <text class="add-text">+ 添加报价项</text>
        </view>

        <view class="btn-primary save-btn" @tap="saveRates">{{ savingRates ? '保存中…' : '保存报价' }}</view>

        <text class="note">
          名称自己定：手机片、相机片、日常、商业都行，客户看到的原样展示。
          价格留空表示面议。成员个人主页展示的报价以此为准。
        </text>
      </view>

      <!-- 档期 -->
      <view class="section">
        <view class="section-head">
          <text class="section-title">档期</text>
          <text class="section-note">点日期切换 可约 / 不接</text>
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

      <view class="bottom-space" />
    </template>
  </view>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import { onLoad } from '@dcloudio/uni-app';
import {
  getStudioMember,
  levelTitle,
  saveMemberAvailability,
  saveMemberRates,
  type StudioMemberDetail,
} from '@/api/index';
import { ensureDevLogin } from '@/api/request';

const loading = ref(true);
const savingRates = ref(false);
const data = ref<StudioMemberDetail | null>(null);
const photographerId = ref('');
const availMap = ref<Record<string, string>>({});
const rateItems = ref<Array<{ title: string; price: string }>>([]);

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

function goBack() {
  uni.navigateBack({ delta: 1 });
}

async function toggleDay(d: { date: string; status: string }) {
  const next = d.status === 'available' ? 'unavailable' : 'available';
  availMap.value = { ...availMap.value, [d.date]: next };
  try {
    await saveMemberAvailability(photographerId.value, [{ date: d.date, status: next }]);
  } catch {
    availMap.value = { ...availMap.value, [d.date]: d.status };
  }
}

function addRate() {
  if (rateItems.value.length >= 20) {
    uni.showToast({ title: '最多 20 个报价项', icon: 'none' });
    return;
  }
  rateItems.value.push({ title: '', price: '' });
}

function removeRate(index: number) {
  rateItems.value.splice(index, 1);
}

async function saveRates() {
  if (savingRates.value) return;

  const rates: Array<{ title: string; priceCent?: number }> = [];
  for (const item of rateItems.value) {
    const title = item.title.trim();
    if (!title) {
      uni.showToast({ title: '报价项名称不能为空', icon: 'none' });
      return;
    }
    const yuan = Number(item.price);
    const priceCent = Number.isFinite(yuan) && yuan > 0 ? Math.round(yuan * 100) : undefined;
    rates.push({ title, ...(priceCent !== undefined ? { priceCent } : {}) });
  }
  if (rates.length === 0) {
    uni.showToast({ title: '至少添加一个报价项', icon: 'none' });
    return;
  }

  savingRates.value = true;
  try {
    await saveMemberRates(photographerId.value, rates);
    uni.showToast({ title: '报价已保存', icon: 'none' });
    await load();
  } catch {
    /* request 内部已提示 */
  } finally {
    savingRates.value = false;
  }
}

async function load() {
  loading.value = true;
  try {
    await ensureDevLogin();
    const detail = await getStudioMember(photographerId.value);
    data.value = detail;
    const map: Record<string, string> = {};
    for (const a of detail.availability) map[a.date] = a.status;
    availMap.value = map;
    rateItems.value = detail.rates.map((r) => ({
      title: r.title,
      price: r.priceCent ? String(Math.round(r.priceCent / 100)) : '',
    }));
  } finally {
    loading.value = false;
  }
}

onLoad(async (options) => {
  photographerId.value = (options?.id as string) ?? '';
  await load();
});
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

.head {
  padding: 24rpx 0 32rpx;
  border-bottom: 1rpx solid $line;
}

.name {
  display: block;
  font-size: 44rpx;
  font-weight: 600;
  letter-spacing: -0.02em;
}

.meta {
  display: block;
  margin-top: 6rpx;
  font-size: 24rpx;
  color: $ink-2;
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

.rate-item {
  padding: 24rpx 0;
  border-bottom: 1rpx solid $line;
}

.rate-title-input {
  font-size: 28rpx;
  height: 52rpx;
  color: $ink;
}

.rate-price-row {
  display: flex;
  align-items: baseline;
  gap: 12rpx;
  margin-top: 6rpx;
}

.rate-price-input {
  flex: 1;
  font-size: 32rpx;
  font-weight: 600;
  height: 48rpx;
}

.rate-unit {
  font-size: 22rpx;
  color: $ink-3;
}

.rate-remove {
  font-size: 22rpx;
  color: $ink-3;
  padding: 8rpx 16rpx;
  border: 1rpx solid $line;
}

.add-row {
  padding: 24rpx 0;
}

.add-text {
  font-size: 26rpx;
  color: $ink;
}

.save-btn {
  margin-top: 16rpx;
}

.note {
  display: block;
  margin-top: 20rpx;
  font-size: 22rpx;
  color: $ink-3;
  line-height: 1.6;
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

.bottom-space {
  height: 120rpx;
}
</style>

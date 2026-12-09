<template>
  <view class="page" v-if="data">
    <!-- 顶部：作品大图，UI 退后 -->
    <view class="cover-wrap">
      <image v-if="coverUrl" :src="coverUrl" mode="aspectFill" class="cover" />
      <view v-else class="cover cover--empty" />
      <view class="back" @tap="goBack">
        <text class="back-text">返回</text>
      </view>
    </view>

    <view class="head">
      <view class="head-row">
        <text class="name">{{ data.displayName }}</text>
        <text class="level">{{ levelTitle(data.level) }}</text>
        <text v-if="data.studio" class="brand-tag" @tap="goStudio">{{ data.studio.name }}</text>
      </view>
      <view class="meta">
        <text class="meta-item">{{ cityName }}</text>
        <text class="meta-sep">·</text>
        <text class="meta-item">{{ data.experienceYears ?? 0 }} 年</text>
        <text class="meta-sep">·</text>
        <text class="meta-item num">{{ data.ratingAvg.toFixed(1) }} 分（{{ data.ratingCount }}）</text>
      </view>
      <view class="douyin" v-if="data.douyin">
        <text class="douyin-label">抖音</text>
        <text class="douyin-id">{{ data.douyin.uniqueId }}</text>
        <text class="douyin-badge" v-if="data.douyin.verified">已核验</text>
      </view>
      <view class="styles">
        <text v-for="(s, i) in data.styles" :key="s" class="style-item">
          {{ i > 0 ? ' · ' : '' }}{{ styleName(s) }}
        </text>
      </view>
      <text class="bio" v-if="data.bio">{{ data.bio }}</text>

      <!-- 品牌服务商旗下摄影师：不是一个人来拍，是一整套团队 -->
      <view class="crew" v-if="data.studio">
        <text class="crew-title">出拍配置</text>
        <text class="crew-line">摄影师 + 商务执行 + 助理 + 灯光/置景（外聘）</text>
        <text class="crew-brand" @tap="goStudio">
          {{ data.studio.name }} · {{ data.studio.headcount ?? '—' }} 人团队 ›
        </text>
      </view>
    </view>

    <!-- 先看人：合作过的艺人/品牌/剧组，是这个圈层最认的背书 -->
    <view class="section" v-if="data.cases.length">
      <view class="section-head">
        <text class="section-title">合作</text>
      </view>
      <view class="case-table">
        <view v-for="c in data.cases" :key="c.id" class="case-row">
          <view class="case-left">
            <text class="case-title">{{ c.title }}</text>
            <text class="case-client">{{ c.clientName ?? '合作方要求不公开' }}</text>
          </view>
          <text class="case-year num">{{ c.year ?? '' }}</text>
        </view>
      </view>
    </view>

    <!-- 再看作品 -->
    <view class="section" v-if="data.albums.length">
      <view class="section-head">
        <text class="section-title">作品</text>
      </view>
      <view v-for="album in data.albums" :key="album.id" class="album">
        <text class="album-title">{{ album.title }}</text>
        <view class="album-grid">
          <image
            v-for="m in album.media"
            :key="m.id"
            :src="m.url"
            mode="aspectFill"
            class="album-img"
          />
        </view>
      </view>
    </view>

    <!-- 档期：决定这一单能不能成 -->
    <view class="section">
      <view class="section-head">
        <text class="section-title">档期</text>
        <text class="section-note">未来 30 天</text>
      </view>
      <view class="calendar">
        <view v-for="d in calendarDays" :key="d.date" class="day-cell">
          <view :class="['day-block', `day-block--${d.status}`, d.isToday ? 'day-block--today' : '']">
            <text class="day-num num">{{ d.day }}</text>
          </view>
        </view>
      </view>
      <view class="legend">
        <view class="legend-item"><view class="legend-dot legend-dot--available" /><text class="legend-text">可约</text></view>
        <view class="legend-item"><view class="legend-dot legend-dot--booked" /><text class="legend-text">已满</text></view>
        <view class="legend-item"><view class="legend-dot legend-dot--unavailable" /><text class="legend-text">不接</text></view>
        <view class="legend-item"><view class="legend-dot legend-dot--tentative" /><text class="legend-text">待确认</text></view>
      </view>
    </view>

    <!-- 报价放在作品和档期之后：客户先认可这个人，再看价格 -->
    <view class="section">
      <view class="section-head">
        <text class="section-title">报价</text>
      </view>
      <view class="price-table">
        <view v-for="pkg in data.packages" :key="pkg.id" class="price-row">
          <view class="price-left">
            <text class="price-name">{{ pkg.title }}</text>
            <text class="price-sub" v-if="pkg.deliverables">
              精修 {{ pkg.deliverables.retouch ?? '-' }} 张
            </text>
          </view>
          <text class="price-value num" v-if="pkg.priceCent != null">¥{{ money(pkg.priceCent) }}</text>
          <text class="price-value price-value--ask" v-else>面议</text>
        </view>
        <view v-if="data.packages.length === 0" class="price-empty">
          <text class="price-sub">报价完善中，可先发起咨询</text>
        </view>
      </view>
    </view>

    <view class="bottom-space" />

    <!-- 投诉入口：低调放在页脚，不打扰正常浏览 -->
    <view class="footer-link" @tap="goComplaint">
      <text class="footer-text">遇到问题？投诉摄影师</text>
    </view>

    <!-- 底部：收藏（弱）+ 立即预约（唯一主操作） -->
    <view class="bottom-bar">
      <view class="btn-ghost favorite-btn" @tap="toggleFavorite">
        <text class="favorite-text">{{ favorited ? '已收藏' : '收藏' }}</text>
      </view>
      <view class="btn-primary bottom-btn" @tap="goBooking">立即预约</view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { onLoad } from '@dcloudio/uni-app';
import { ensureDevLogin, request } from '@/api/request';
import { getPhotographer, levelTitle, type PhotographerDetail } from '@/api/index';

const STYLE_NAMES: Record<string, string> = {
  film: '胶片感',
  japanese: '日系',
  korean: '韩系',
  fashion: '时尚大片',
  emotion: '情绪',
  documentary: '纪实',
  retro: '复古',
  y2k: 'Y2K',
  guofeng: '古风',
  studio: '棚拍',
  outdoor: '外景',
  street: '街拍',
  travel: '旅拍',
  on_location: '活动现场',
  bts: '探班花絮',
};

const data = ref<PhotographerDetail | null>(null);
const photographerId = ref('');
const favorited = ref(false);

const CITY_NAMES: Record<string, string> = { '330100': '杭州', '310100': '上海', '110100': '北京' };

const coverUrl = computed(() => data.value?.albums?.[0]?.media?.[0]?.url ?? null);
const cityName = computed(() => CITY_NAMES[data.value?.cityCode ?? ''] ?? data.value?.cityCode ?? '');

const calendarDays = computed(() => {
  const map = new Map<string, string>();
  for (const a of data.value?.availability ?? []) map.set(a.date, a.status);

  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const days: { date: string; day: number; status: string; isToday: boolean }[] = [];

  for (let i = 0; i < 30; i += 1) {
    const d = new Date(today.getTime() + i * 86400000);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    days.push({
      date: key,
      day: d.getDate(),
      status: map.get(key) ?? 'unknown',
      isToday: i === 0,
    });
  }
  return days;
});

function styleName(code: string) {
  return STYLE_NAMES[code] ?? code;
}

function money(cent: number) {
  return (cent / 100).toLocaleString('zh-CN');
}

function goBack() {
  uni.navigateBack({ delta: 1 });
}

function goBooking() {
  uni.navigateTo({ url: `/pages/booking/create?id=${photographerId.value}` });
}

function goStudio() {
  if (!data.value?.studio) return;
  uni.navigateTo({ url: `/pages/studio/detail?id=${data.value.studio.slug}` });
}

function goComplaint() {
  uni.navigateTo({ url: `/pages/complaint/index?id=${photographerId.value}` });
}

async function toggleFavorite() {
  if (!photographerId.value) return;
  try {
    if (favorited.value) {
      await request(`/favorites/${photographerId.value}`, { method: 'DELETE' });
      favorited.value = false;
    } else {
      await request(`/favorites/${photographerId.value}`, { method: 'POST' });
      favorited.value = true;
    }
  } catch {
    // request 内部已 toast
  }
}

onLoad(async (options) => {
  photographerId.value = (options?.id as string) ?? '';
  await ensureDevLogin();
  data.value = await getPhotographer(photographerId.value);
  try {
    const status = await request<{ favorited: boolean }>(`/favorites/${photographerId.value}/status`);
    favorited.value = status.favorited;
  } catch {
    favorited.value = false;
  }
});
</script>

<style lang="scss" scoped>
.page {
  min-height: 100vh;
  background: $ground;
}

.cover-wrap {
  position: relative;
}

.cover {
  width: 100%;
  height: 700rpx;
  display: block;
  background: $dark;
}

.cover--empty {
  display: block;
}

.back {
  position: absolute;
  top: 48rpx;
  left: 24rpx;
  padding: 12rpx 20rpx;
  background: rgba(0, 0, 0, 0.45);
}

.back-text {
  font-size: 24rpx;
  color: #fff;
}

.head {
  padding: 32rpx $page-x 8rpx;
}

.head-row {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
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

.brand-tag {
  font-size: 22rpx;
  color: $ink;
  padding: 4rpx 12rpx;
  border: 1rpx solid $line;
  background: $surface;
}

.crew {
  margin-top: 24rpx;
  padding: 20rpx 24rpx;
  background: $surface;
  border-left: 4rpx solid $ink;
}

.crew-title {
  display: block;
  font-size: 22rpx;
  color: $ink-3;
}

.crew-line {
  display: block;
  margin-top: 6rpx;
  font-size: 26rpx;
  color: $ink;
  line-height: 1.5;
}

.crew-brand {
  display: block;
  margin-top: 10rpx;
  font-size: 22rpx;
  color: $ink-2;
  text-decoration: underline;
}

.meta {
  display: flex;
  align-items: baseline;
  gap: 8rpx;
  margin-top: 8rpx;
}

.meta-item {
  font-size: 24rpx;
  color: $ink-2;
}

.meta-sep {
  font-size: 24rpx;
  color: $ink-3;
}

.douyin {
  display: flex;
  align-items: baseline;
  gap: 10rpx;
  margin-top: 16rpx;
}

.douyin-label {
  font-size: 22rpx;
  color: #fff;
  background: $ink;
  padding: 2rpx 10rpx;
}

.douyin-id {
  font-size: 24rpx;
  color: $ink-2;
}

.douyin-badge {
  font-size: 22rpx;
  color: $ok;
}

.styles {
  margin-top: 16rpx;
}

.style-item {
  font-size: 24rpx;
  color: $ink-2;
}

.bio {
  display: block;
  margin-top: 20rpx;
  font-size: 26rpx;
  line-height: 1.6;
  color: $ink-2;
}

.section {
  padding: 48rpx $page-x 0;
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

.case-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  padding: 22rpx 0;
  border-bottom: 1rpx solid $line;
}

.case-left {
  display: flex;
  flex-direction: column;
}

.case-title {
  font-size: 28rpx;
}

.case-client {
  font-size: 22rpx;
  color: $ink-3;
  margin-top: 2rpx;
}

.case-year {
  font-size: 24rpx;
  color: $ink-3;
}

.album {
  margin-top: 32rpx;
}

.album-title {
  font-size: 26rpx;
  color: $ink-2;
}

.album-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 6rpx;
  margin-top: 12rpx;
}

.album-img {
  width: 100%;
  height: 340rpx;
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
  background: #ece9e3;
}

.day-num {
  font-size: 22rpx;
  color: $ink-2;
}

.day-block--available {
  background: $ink;
}

.day-block--available .day-num {
  color: #fff;
}

.day-block--booked {
  background: #d3cec4;
}

.day-block--unavailable {
  background: #b9b3a8;
}

.day-block--tentative {
  background: rgba(217, 58, 43, 0.35);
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

.legend-dot--booked {
  background: #d3cec4;
}

.legend-dot--unavailable {
  background: #b9b3a8;
}

.legend-dot--tentative {
  background: rgba(217, 58, 43, 0.35);
}

.legend-text {
  font-size: 22rpx;
  color: $ink-3;
}

.price-table {
  padding-top: 4rpx;
}

.price-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  column-gap: 24rpx;
  align-items: baseline;
  padding: 22rpx 0;
  border-bottom: 1rpx solid $line;
}

.price-left {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.price-name {
  font-size: 28rpx;
  color: $ink;
}

.price-sub {
  font-size: 22rpx;
  color: $ink-3;
  margin-top: 2rpx;
}

.price-value {
  font-size: 32rpx;
  font-weight: 600;
  color: $ink;
  white-space: nowrap;
}

.price-empty {
  padding: 24rpx 0;
}

.bottom-space {
  height: 200rpx;
}

.footer-link {
  padding: 0 $page-x 180rpx;
}

.footer-text {
  font-size: 22rpx;
  color: $ink-3;
  text-decoration: underline;
}

.bottom-bar {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  display: flex;
  gap: 20rpx;
  padding: 20rpx $page-x calc(20rpx + env(safe-area-inset-bottom));
  background: $surface;
  border-top: 1rpx solid $line;
}

.favorite-btn {
  width: 180rpx;
  flex-shrink: 0;
}

.favorite-text {
  font-size: 28rpx;
}

.bottom-btn {
  flex: 1;
}

.price-value--ask {
  font-size: 26rpx;
  font-weight: 400;
  color: $ink-2;
}
</style>

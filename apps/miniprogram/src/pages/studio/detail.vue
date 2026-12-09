<template>
  <view class="page" v-if="data">
    <!-- 封面 -->
    <view class="cover-wrap">
      <image v-if="data.coverUrl" :src="data.coverUrl" mode="aspectFill" class="cover" />
      <view v-else class="cover cover--empty" />
      <view class="back" @tap="goBack"><text class="back-text">返回</text></view>
    </view>

    <!-- 身份 -->
    <view class="head">
      <view class="head-row">
        <image v-if="data.logoUrl" :src="data.logoUrl" mode="aspectFill" class="logo" />
        <view v-else class="logo logo--empty" />
        <view class="head-main">
          <view class="name-row">
            <text class="name">{{ data.name }}</text>
            <text class="level">{{ levelLabel(data.level) }}</text>
          </view>
          <text class="meta">
            {{ cityLabel(data.cityCode) }}
            <text v-if="data.foundedYear"> · {{ data.foundedYear }} 年成立</text>
            <text v-if="data.headcount"> · {{ data.headcount }} 人</text>
          </text>
          <text class="rating num" v-if="data.ratingCount">★ {{ data.ratingAvg.toFixed(1) }}（{{ data.ratingCount }}）</text>
        </view>
      </view>
      <text class="tagline" v-if="data.tagline">{{ data.tagline }}</text>
      <text class="intro" v-if="data.intro">{{ data.intro }}</text>
    </view>

    <!-- 团队配置：团队相对个人的核心卖点 -->
    <view class="section">
      <view class="section-head"><text class="section-title">团队配置</text></view>
      <view class="config-grid">
        <view class="config-item">
          <text class="config-num num">{{ data.businessCount ?? 0 }}</text>
          <text class="config-label">商务</text>
        </view>
        <view class="config-item">
          <text class="config-num num">{{ data.executionCount ?? 0 }}</text>
          <text class="config-label">执行</text>
        </view>
        <view class="config-item">
          <text class="config-num num">{{ data.photographerCount ?? 0 }}</text>
          <text class="config-label">摄影</text>
        </view>
        <view class="config-item">
          <text class="config-num num">{{ data.postCount ?? 0 }}</text>
          <text class="config-label">后期</text>
        </view>
      </view>
      <view class="info-row">
        <text class="info-k">服务城市</text>
        <text class="info-v">{{ serviceCityLabels }}</text>
      </view>
      <view class="info-row">
        <text class="info-k">服务类型</text>
        <text class="info-v">{{ categoryLabels }}</text>
      </view>
      <view class="info-row">
        <text class="info-k">擅长风格</text>
        <text class="info-v">{{ styleLabels }}</text>
      </view>
      <view class="info-row" v-if="data.acceptsTravel">
        <text class="info-k">外地</text>
        <text class="info-v">可出差，差旅另计</text>
      </view>
    </view>

    <!-- 合作方 -->
    <view class="section" v-if="data.partners.length">
      <view class="section-head"><text class="section-title">合作方</text></view>
      <view class="partners">
        <text v-for="p in data.partners" :key="p" class="partner">{{ p }}</text>
      </view>
    </view>

    <!-- 成员 -->
    <view class="section" v-if="data.members.length">
      <view class="section-head">
        <text class="section-title">团队成员</text>
        <text class="section-note num">{{ data.members.length }}</text>
      </view>
      <view
        v-for="m in data.members"
        :key="m.photographerId"
        class="member"
        @tap="goPhotographer(m.photographerId)"
      >
        <image v-if="m.coverUrl" :src="m.coverUrl" mode="aspectFill" class="member-cover" />
        <view v-else class="member-cover member-cover--empty" />
        <view class="member-body">
          <view class="member-row">
            <text class="member-name">{{ m.displayName }}</text>
            <text class="member-level">{{ levelTitle(m.level) }}</text>
          </view>
          <text class="member-styles">{{ m.styles.map(styleName).join(' · ') }}</text>
          <view class="member-rates" v-if="m.rates && m.rates.length">
            <text v-for="r in m.rates.slice(0, 3)" :key="r.title" class="member-rate">
              {{ r.title }}<text class="member-rate-price num">{{ r.priceCent ? ` ¥${money(r.priceCent)}` : ' 面议' }}</text>
            </text>
          </view>
          <text class="member-hint">查看档期与作品 ›</text>
        </view>
        <text class="member-arrow">›</text>
      </view>
    </view>

    <!-- 报价规则（团队自己决定是否展示） -->
    <view class="section" v-if="visibleRules.length">
      <view class="section-head"><text class="section-title">报价规则</text></view>
      <view v-for="r in visibleRules" :key="r.label" class="rule-row">
        <text class="rule-k">{{ r.label }}</text>
        <text class="rule-v">{{ r.value }}</text>
      </view>
    </view>

    <!-- 团队没有档期和统一报价：都挂在成员身上 -->
    <view class="section" v-if="data.members.length">
      <text class="note-line">
        团队不设统一档期和报价：每位摄影师有各自的档期与报价，点上方成员查看。
      </text>
    </view>

    <view class="bottom-space" />
    <view class="bottom-bar">
      <view class="btn-primary bottom-btn" @tap="goInquiry">发起咨询</view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { onLoad } from '@dcloudio/uni-app';
import { ensureDevLogin } from '@/api/request';
import { getCities, getStudioDetail, levelTitle, type City, type StudioDetail } from '@/api/index';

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

const CATEGORY_NAMES: Record<string, string> = {
  artist_portrait: '艺人写真',
  drama_still: '剧宣跟拍',
  brand_ad: '品牌广告',
  influencer_content: '达人内容',
  event_record: '活动记录',
  product: '产品图',
  poster: '海报拍摄',
};

const data = ref<StudioDetail | null>(null);
const studioId = ref('');
const cities = ref<City[]>([]);

const LEVEL_LABEL: Record<string, string> = {
  brand: '品牌服务商',
  certified: '认证服务商',
  onboarding: '入驻团队',
};

function levelLabel(l: string) {
  return LEVEL_LABEL[l] ?? l;
}

function cityLabel(code: string) {
  return cities.value.find((c) => c.code === code)?.name ?? code;
}

function styleName(code: string) {
  return STYLE_NAMES[code] ?? code;
}

function money(cent: number) {
  return (cent / 100).toLocaleString('zh-CN');
}

const serviceCityLabels = computed(() =>
  (data.value?.serviceCities ?? []).map(cityLabel).join(' / '),
);
const categoryLabels = computed(() =>
  (data.value?.categories ?? []).map((c) => CATEGORY_NAMES[c] ?? c).join(' · '),
);
const styleLabels = computed(() =>
  (data.value?.styles ?? []).map((s) => STYLE_NAMES[s] ?? s).join(' · '),
);

const visibleRules = computed(() => {
  const s = data.value;
  if (!s) return [];
  const out: Array<{ label: string; value: string }> = [];
  if (s.showBulkDiscount && s.bulkMinPieces && s.bulkDiscountRate) {
    out.push({
      label: '批量折扣',
      value: `${s.bulkMinPieces} 条以上 ${Math.round(Number(s.bulkDiscountRate) * 100) / 10} 折`,
    });
  }
  if (s.showRushSurcharge && s.rushSurchargeRate) {
    out.push({
      label: '急单加价',
      value: `+${Math.round(Number(s.rushSurchargeRate) * 100)}%（48 小时内出方案 / 出片）`,
    });
  }
  if (s.showGroupSurcharge && s.groupMinPersons && s.groupSurchargeRate) {
    out.push({
      label: '群像加价',
      value: `${s.groupMinPersons} 人以上，每多 1 人 +${Math.round(Number(s.groupSurchargeRate) * 100)}%`,
    });
  }
  return out;
});

const calendarDays = computed(() => {
  const map = new Map<string, string>();
  for (const a of data.value?.availability ?? []) map.set(a.date, a.status);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const days: { date: string; day: number; status: string; isToday: boolean }[] = [];
  for (let i = 0; i < 30; i += 1) {
    const d = new Date(today.getTime() + i * 86400000);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    days.push({ date: key, day: d.getDate(), status: map.get(key) ?? 'unknown', isToday: i === 0 });
  }
  return days;
});

function goBack() {
  uni.navigateBack({ delta: 1 });
}

function goPhotographer(id: string) {
  uni.navigateTo({ url: `/pages/photographer/detail?id=${id}` });
}

function goInquiry() {
  if (!data.value) return;
  uni.navigateTo({ url: `/pages/booking/create?studioId=${data.value.id}` });
}

onLoad(async (options) => {
  studioId.value = (options?.id ?? options?.slug ?? '') as string;
  await ensureDevLogin();
  const [detail, cityList] = await Promise.all([
    getStudioDetail(studioId.value),
    getCities().catch(() => [] as City[]),
  ]);
  data.value = detail;
  cities.value = cityList;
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
  height: 640rpx;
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
  gap: 24rpx;
}

.logo {
  width: 120rpx;
  height: 120rpx;
  flex-shrink: 0;
}

.logo--empty {
  background: #e6e2da;
}

.head-main {
  flex: 1;
  min-width: 0;
}

.name-row {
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
  font-size: 22rpx;
  font-weight: 600;
  color: $accent;
}

.meta {
  display: block;
  margin-top: 6rpx;
  font-size: 24rpx;
  color: $ink-2;
}

.rating {
  display: block;
  margin-top: 4rpx;
  font-size: 24rpx;
  color: $ink-2;
}

.tagline {
  display: block;
  margin-top: 24rpx;
  font-size: 30rpx;
  font-weight: 600;
  line-height: 1.4;
}

.intro {
  display: block;
  margin-top: 16rpx;
  font-size: 26rpx;
  line-height: 1.65;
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

/* 团队配置：四个数字并排，一眼看出正规程度 */
.config-grid {
  display: flex;
  margin-top: 8rpx;
}

.config-item {
  flex: 1;
  padding: 24rpx 0;
}

.config-num {
  display: block;
  font-size: 48rpx;
  font-weight: 600;
  letter-spacing: -0.02em;
  line-height: 1.1;
}

.config-label {
  display: block;
  margin-top: 4rpx;
  font-size: 22rpx;
  color: $ink-3;
}

.info-row {
  display: flex;
  gap: 24rpx;
  padding: 16rpx 0;
  border-top: 1rpx solid $line;
}

.info-k {
  width: 120rpx;
  flex-shrink: 0;
  font-size: 24rpx;
  color: $ink-3;
}

.info-v {
  flex: 1;
  font-size: 26rpx;
}

.partners {
  display: flex;
  flex-wrap: wrap;
  gap: 12rpx;
  padding-top: 20rpx;
}

.partner {
  padding: 10rpx 20rpx;
  font-size: 24rpx;
  color: $ink;
  background: $surface;
  border: 1rpx solid $line;
}

.member {
  display: flex;
  align-items: center;
  gap: 20rpx;
  padding: 24rpx 0;
  border-bottom: 1rpx solid $line;
}

.member-cover {
  width: 120rpx;
  height: 120rpx;
  flex-shrink: 0;
}

.member-cover--empty {
  background: #e6e2da;
}

.member-body {
  flex: 1;
  min-width: 0;
}

.member-row {
  display: flex;
  align-items: baseline;
  gap: 12rpx;
}

.member-name {
  font-size: 30rpx;
  font-weight: 600;
}

.member-level {
  font-size: 22rpx;
  color: $accent;
}

.member-styles {
  display: block;
  margin-top: 4rpx;
  font-size: 22rpx;
  color: $ink-2;
}

.member-rates {
  display: flex;
  flex-wrap: wrap;
  gap: 8rpx;
  margin-top: 10rpx;
}

.member-rate {
  font-size: 22rpx;
  color: $ink-2;
  background: $ground;
  padding: 4rpx 12rpx;
}

.member-rate-price {
  font-weight: 600;
  color: $ink;
}

.member-hint {
  display: block;
  margin-top: 10rpx;
  font-size: 22rpx;
  color: $ink-3;
}

.note-line {
  display: block;
  font-size: 22rpx;
  color: $ink-3;
  line-height: 1.6;
}

.rule-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  padding: 20rpx 0;
  border-bottom: 1rpx solid $line;
}

.rule-k {
  font-size: 24rpx;
  color: $ink-2;
}

.rule-v {
  font-size: 26rpx;
  font-weight: 600;
}

.member-arrow {
  font-size: 32rpx;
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

.legend-text {
  font-size: 22rpx;
  color: $ink-3;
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

.price-value--ask {
  font-size: 26rpx;
  font-weight: 400;
  color: $ink-2;
}

.price-empty {
  padding: 24rpx 0;
}

.bottom-space {
  height: 200rpx;
}

.bottom-bar {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  padding: 20rpx $page-x calc(20rpx + env(safe-area-inset-bottom));
  background: $surface;
  border-top: 1rpx solid $line;
}

.bottom-btn {
  width: 100%;
}
</style>
